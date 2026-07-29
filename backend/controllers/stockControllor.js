import News from "../models/newsmodel.js";
import User from "../models/usermodel.js";
import { fetchMarketData } from "../services/finnhubService.js";
import { runQuantAnalysisPipeline } from "../utils/quantEngine.js";
import { 
  runGroqStep0_ContextSummarizer, 
  runGroqPass1_SectorExtraction, 
  runGroqPass2_Synthesis, 
  discoverIndustryTitans 
} from "../../gen_ai/index.js";

// runGroqStep0_ContextSummarizer, runGroqPass1_SectorExtraction, and runGroqPass2_Synthesis are imported from gen_ai

/**
 * Controller: On-Demand Stock Impact & Quant Trajectory Analysis Engine
 */
export const analyzeStockImpactController = async (req, res) => {
  try {
    const { newsId } = req.params;

    // Check in main News collection
    let news = await News.findById(newsId);
    let isUserBookmark = false;
    let targetUser = null;

    if (!news && req.user) {
      targetUser = await User.findById(req.user.id);
      if (targetUser && targetUser.bookmarkedNews) {
        const found = targetUser.bookmarkedNews.find(b => String(b.newsId || b._id) === String(newsId));
        if (found) {
          isUserBookmark = true;
          news = found;
        }
      }
    }

    if (!news) return res.status(404).json({ message: "News article not found" });

    // Bypass cache if user clicked re-analyze or if force query is passed
    if (news.stockAnalysis && news.stockAnalysis.analyzedAt && !news.stockAnalysis.isLowImpact && req.query.force !== "true") {
      console.log("[STOCK ANALYSIS CACHE HIT]: Returning cached quant report from MongoDB.");
      return res.status(200).json({
        message: "Loaded from cache",
        stockAnalysis: news.stockAnalysis
      });
    }

    // Step 0: Generate in-memory concise news summary context
    const conciseSummary = await runGroqStep0_ContextSummarizer(news.title, news.description || "");

    // Pass 1: AI Sector Extraction & Severity % Rating (using GROQ_API_KEY_1 + Step 0 context summary)
    const pass1Data = await runGroqPass1_SectorExtraction(news.title, news.description || "", conciseSummary);

    // Guardrail: Threshold lowered to 5% as requested
    if (pass1Data.severityRating < 5) {
      const lowImpactAnalysis = {
        analyzedAt: new Date(),
        severityRating: pass1Data.severityRating,
        sentiment: pass1Data.sentiment || "Neutral",
        sentimentScore: pass1Data.sentimentScore || 0,
        primarySector: pass1Data.primarySector || "General",
        secondarySectors: pass1Data.secondarySectors || [],
        isLowImpact: true,
        lowImpactMessage: `ℹ️ Low Market Exposure (~${pass1Data.severityRating}% Severity). Negligible price target drift anticipated for this story.`,
        stocks: [],
        aiExecutiveBriefing: `Low Market Impact Assessment: This news story registers a ${pass1Data.severityRating}% market severity rating. Economic impact is localized with negligible systemic transmission to equity markets.`
      };

      if (isUserBookmark && targetUser) {
        const idx = targetUser.bookmarkedNews.findIndex(b => String(b.newsId || b._id) === String(newsId));
        if (idx > -1) {
          targetUser.bookmarkedNews[idx].stockAnalysis = lowImpactAnalysis;
          await targetUser.save();
        }
      } else if (news.save) {
        news.stockAnalysis = lowImpactAnalysis;
        await news.save();
      }

      return res.status(200).json({
        message: "Low impact analysis complete",
        stockAnalysis: lowImpactAnalysis
      });
    }


    // Step 2: Discover Industry Titans via Tavily (Live Web Search using Groq-generated search query)
    const titans = await discoverIndustryTitans(
      pass1Data.primarySector, 
      pass1Data.secondarySectors, 
      pass1Data.affectedTickers,
      news.title,
      pass1Data.searchQuery || ""
    );

    // Step 3 & 4: Ingest Live quotes/profiles via Finnhub/Yahoo & Run Quant Engine + Real Timestamp Historical Verification
    const quantStocks = [];
    let accurateMatchesCount = 0;
    let verifiedCount = 0;
    const newsPublishedAt = news.publishedAt || news.createdAt;

    for (const titan of titans) {
      const marketData = await fetchMarketData(titan.ticker, newsPublishedAt, pass1Data.primarySector || "");
      if (!marketData) continue;

      // Skip private/unlisted startup tickers that hit the default $100/₹100 fallback with no historical tracking
      if (marketData.currentPrice === 100 && !marketData.isHistorical) {
        console.log(`[STOCK CONTROLLER]: Skipped private/unlisted fallback ticker '${marketData.ticker}'`);
        continue;
      }

      const quantResult = runQuantAnalysisPipeline({
        ticker: marketData.ticker,
        companyName: titan.name || marketData.companyName,
        severityRating: pass1Data.severityRating,
        sentimentScore: pass1Data.sentimentScore,
        currentPrice: marketData.currentPrice,
        publishedPriceBaseline: marketData.publishedPriceBaseline,
        beta: marketData.beta,
        volume: marketData.volume,
        fiftyTwoWeekHigh: marketData.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: marketData.fiftyTwoWeekLow,
        sma50: marketData.sma50,
        sma200: marketData.sma200,
        rsi: marketData.rsi,
        orderType: titan.orderType,
        isHistorical: marketData.isHistorical
      });

      // Pass currency to results
      quantResult.currency = marketData.currency || "USD";

      // If historical data verified
      if (marketData.isHistorical) {
        verifiedCount++;
        // Override with exact realized calculation from marketData
        quantResult.realizedPercentChange = marketData.realizedPercentChange;
        quantResult.realizedDollarChange = marketData.realizedDollarChange;
        
        // Re-evaluate accuracy based on exact realized values + Directional Consistency Check
        const traj = quantResult.trajectory;
        const change = marketData.realizedPercentChange;
        const drift = quantResult.percentDrift;

        // Directional Mismatch Check: if predicted growth (+) but actual fell (-), or vice versa
        const hasDirectionMismatch = (drift > 0.05 && change < -0.05) || (drift < -0.05 && change > 0.05);

        if (hasDirectionMismatch) {
          quantResult.isAccurate = false;
        } else {
          quantResult.isAccurate = (
            (traj === "BULLISH_SURGE" && change > 0.2) ||
            (traj === "BEARISH_DIP" && change < -0.2) ||
            (traj === "NEUTRAL_HOLD" && Math.abs(change) <= 1.5)
          );
        }
        quantResult.verificationStatus = quantResult.isAccurate ? "ACCURATE_MATCH" : "MARKET_DIVERGENT";

        if (quantResult.isAccurate) {
          accurateMatchesCount++;
        }
      }

      quantStocks.push(quantResult);
    }

    const overallAccuracyScore = verifiedCount > 0 
      ? Math.round((accurateMatchesCount / verifiedCount) * 100) 
      : null;

    // Pass 2: AI Trade Briefing (News Narrative + Yahoo + HFT Quant Math)
    const briefing = await runGroqPass2_Synthesis(news.title, news.description, quantStocks, pass1Data);

    const fullStockAnalysis = {
      analyzedAt: new Date(),
      newsPublishedAt,
      severityRating: pass1Data.severityRating,
      sentiment: pass1Data.sentiment,
      sentimentScore: pass1Data.sentimentScore,
      primarySector: pass1Data.primarySector,
      secondarySectors: pass1Data.secondarySectors,
      isLowImpact: false,
      lowImpactMessage: "",
      overallAccuracyScore,
      verifiedCount, // Add verified count to schema
      stocks: quantStocks,
      aiExecutiveBriefing: briefing
    };

    // Save to MongoDB Cache
    if (isUserBookmark && targetUser) {
      const idx = targetUser.bookmarkedNews.findIndex(b => String(b.newsId || b._id) === String(newsId));
      if (idx > -1) {
        targetUser.bookmarkedNews[idx].stockAnalysis = fullStockAnalysis;
        await targetUser.save();
      }
    } else if (news.save) {
      news.stockAnalysis = fullStockAnalysis;
      await news.save();
    }

    return res.status(200).json({
      message: "Stock analysis engine completed successfully",
      stockAnalysis: fullStockAnalysis
    });
  } catch (error) {
    console.error("Stock impact analysis error:", error);
    return res.status(500).json({ message: "Internal server error analyzing stock impact" });
  }
};

/**
 * Controller: Fetch All Analyzed Stock Reports for Stock Intelligence Section
 */
export const getStockIntelligenceController = async (req, res) => {
  try {
    const query = {
      "stockAnalysis.analyzedAt": { $exists: true }
    };

    const publicAnalyzed = await News.find(query).sort({ "stockAnalysis.analyzedAt": -1 }).limit(50);
    const stockList = [...publicAnalyzed];

    if (req.user) {
      const user = await User.findById(req.user.id);
      if (user && user.bookmarkedNews) {
        user.bookmarkedNews.forEach(b => {
          if (b.stockAnalysis && b.stockAnalysis.analyzedAt) {
            const exists = stockList.some(item => String(item._id || item.newsId) === String(b.newsId || b._id));
            if (!exists) {
              stockList.push({
                _id: b.newsId || b._id,
                title: b.title,
                description: b.description,
                aiSummary: b.aiSummary,
                url: b.url,
                source: b.source,
                category: b.category,
                publishedAt: b.publishedAt || b.savedAt,
                stockAnalysis: b.stockAnalysis
              });
            }
          }
        });
      }
    }

    return res.status(200).json(stockList);
  } catch (error) {
    console.error("Get Stock Intelligence error:", error);
    return res.status(500).json({ message: "Internal server error fetching stock intelligence" });
  }
};

/**
 * Controller: Delete Stock Analysis Report (Completely unsets stockAnalysis from MongoDB)
 */
export const deleteStockAnalysisController = async (req, res) => {
  try {
    const { newsId } = req.params;
    const strNewsId = String(newsId);

    // 1. Purge from News collection
    await News.findByIdAndUpdate(newsId, { $unset: { stockAnalysis: 1 } });

    // 2. Purge from User bookmarkedNews
    if (req.user) {
      const user = await User.findById(req.user.id);
      if (user && user.bookmarkedNews) {
        user.bookmarkedNews.forEach((b) => {
          if (String(b.newsId || b._id) === strNewsId) {
            b.stockAnalysis = undefined;
          }
        });
        await user.save();
      }
    }

    console.log(`[STOCK ANALYSIS PURGED]: Stock report for news '${strNewsId}' completely unset from MongoDB.`);
    return res.status(200).json({ message: "Stock analysis report deleted successfully" });
  } catch (error) {
    console.error("Delete stock analysis error:", error);
    return res.status(500).json({ message: "Internal server error deleting stock report" });
  }
};
