import News from "../models/newsmodel.js";
import { classifyNewsCategory } from "../utils/newsClassifier.js";
import { io } from "../socket.js";
import User from "../models/usermodel.js";
import { findDuplicateStory } from "../utils/newsDeduplicator.js";
import { generateGroqAISummary } from "../../gen_ai/index.js";

/**
 * Sample curated real-time financial news fallback pool
 */
const SAMPLE_NEWS_POOL = [
  {
    title: "Federal Reserve Signals Potential Rate Adjustments Amid Inflation Cooling",
    description: "Central bank officials hint at monetary policy easing as core inflation metrics stabilize across major market sectors.",
    url: "https://www.bloomberg.com/markets",
    source: "Bloomberg Finance",
    category: "Market"
  },
  {
    title: "NVIDIA Unveils Next-Gen AI Accelerator Architecture For Enterprise Datacenters",
    description: "The new GPU architecture promises 4x throughput for large language model inference and training workloads.",
    url: "https://techcrunch.com/category/artificial-intelligence/",
    source: "TechCrunch AI",
    category: "AI"
  },
  {
    title: "Global Crude Oil Prices Surge 3.5% Following Middle East Transit Bottlenecks",
    description: "Energy markets react as key maritime shipping channels experience unexpected logistical delays, driving Brent Crude futures higher.",
    url: "https://www.reuters.com/business/energy/",
    source: "Reuters Energy",
    category: "Global"
  },
  {
    title: "FDA Grants Accelerated Approval for Breakthrough Gene-Editing Oncology Treatment",
    description: "Biotech firm receives green light for targeted therapy demonstrating 82% remission rates in Phase 3 clinical trials.",
    url: "https://www.cnbc.com/health-care/",
    source: "BioWorld Healthcare",
    category: "Healthcare"
  },
  {
    title: "Government Announces $15B Clean Energy & Battery Storage Infrastructure Package",
    description: "New federal incentive scheme targets domestic EV battery manufacturing, grid modernization, and solar farm development.",
    url: "https://www.ft.com/climate-capital",
    source: "Financial Times",
    category: "Current Affairs"
  }
];

/**
 * Helper: Fetch live breaking news from Google News RSS Feeds (100% Free, No API Key needed)
 */
const fetchGoogleNewsRSS = async () => {
  const rssUrls = [
    "https://news.google.com/rss/headlines/section/topic/BUSINESS",
    "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY",
    "https://news.google.com/rss/headlines/section/topic/HEALTH",
    "https://news.google.com/rss/headlines/section/topic/WORLD"
  ];

  const articles = [];

  for (const feedUrl of rssUrls) {
    try {
      const response = await fetch(feedUrl);
      const xml = await response.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

      for (const itemXml of items.slice(0, 4)) {
        const titleMatch = itemXml.match(/<title>(.*?)<\/title>/);
        const linkMatch = itemXml.match(/<link>(.*?)<\/link>/);
        const pubDateMatch = itemXml.match(/<pubDate>(.*?)<\/pubDate>/);
        const sourceMatch = itemXml.match(/<source[^>]*>(.*?)<\/source>/);

        let rawTitle = titleMatch ? titleMatch[1].replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1').replace(/&amp;/g, '&') : '';
        let rawLink = linkMatch ? linkMatch[1] : '';
        let sourceName = sourceMatch ? sourceMatch[1].replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1') : 'Global News';

        if (rawTitle && rawLink) {
          articles.push({
            title: rawTitle.trim(),
            description: rawTitle.trim(),
            url: rawLink.trim(),
            source: sourceName.trim(),
            publishedAt: pubDateMatch ? new Date(pubDateMatch[1]) : new Date(),
            category: classifyNewsCategory(rawTitle, "")
          });
        }
      }
    } catch (e) {
      console.error("[GOOGLE RSS FETCH ERROR]:", e.message);
    }
  }

  return articles;
};

/**
 * Fetch and Store News Service
 * Rate-limited to max 5 articles per cycle
 */
export const fetchAndStoreNews = async () => {
  try {
    let freshArticles = [];

    // 1. Try Google News RSS first (100% Free Live International News)
    try {
      freshArticles = await fetchGoogleNewsRSS();
    } catch (rssErr) {
      console.log("[NEWS INGESTION] Google RSS fetch error:", rssErr.message);
    }

    // 2. Attempt external NewsAPI if configured
    if (freshArticles.length === 0 && process.env.NEWS_API_KEY) {
      try {
        const response = await fetch(
          `https://newsapi.org/v2/top-headlines?category=business&language=en&pageSize=10&apiKey=${process.env.NEWS_API_KEY}`
        );
        const data = await response.json();
        if (data && data.articles) {
          freshArticles = data.articles.map(art => ({
            title: art.title,
            description: art.description || art.title,
            url: art.url || "https://news.google.com",
            source: art.source?.name || "Global News",
            publishedAt: art.publishedAt ? new Date(art.publishedAt) : new Date(),
            category: classifyNewsCategory(art.title, art.description || "")
          }));
        }
      } catch (apiErr) {
        console.log("[NEWS INGESTION] External News API error:", apiErr.message);
      }
    }

    // 3. Fallback to sample pool if no articles found
    if (freshArticles.length === 0) {
      const shuffled = [...SAMPLE_NEWS_POOL].sort(() => 0.5 - Math.random());
      freshArticles = shuffled.slice(0, 5).map((item) => ({
        title: item.title,
        description: item.description,
        url: item.url,
        source: item.source,
        category: item.category || classifyNewsCategory(item.title, item.description),
        publishedAt: new Date()
      }));
    }

    // STRICT CAP: Process AT MOST 5 articles per cycle
    const cappedArticles = freshArticles.slice(0, 5);
    const savedDocs = [];

    // Query active news from past 24 hours for similarity evaluation
    const past24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const activeNews = await News.find({ createdAt: { $gte: past24Hours } });

    for (const article of cappedArticles) {
      // Run 75% Jaccard Similarity Deduplication check
      const { isDuplicate, match, score } = findDuplicateStory(article, activeNews, 0.75);

      if (isDuplicate && match) {
        const sourceExists = match.relatedSources?.some(s => s.url === article.url || s.source === article.source) || match.source === article.source;
        if (!sourceExists) {
          match.relatedSources = match.relatedSources || [];
          match.relatedSources.push({ source: article.source, url: article.url });
          await match.save();
          console.log(`[DEDUPLICATOR 75%] Cluster matched "${article.title}" to "${match.title}" (Score: ${(score * 100).toFixed(1)}%). Added alternate source.`);
        }
      } else {
        const newDoc = await News.create({
          title: article.title,
          description: article.description,
          url: article.url,
          source: article.source,
          category: article.category || classifyNewsCategory(article.title, article.description),
          publishedAt: article.publishedAt || new Date(),
          relatedSources: []
        });
        savedDocs.push(newDoc);
        activeNews.push(newDoc);
      }
    }

    if (savedDocs.length > 0) {
      console.log(`[NEWS ENGINE SUCCESS] Ingested & stored ${savedDocs.length} fresh articles (Max 5/min limit enforced).`);
      if (io) {
        io.emit("newNewsArticles", savedDocs);
      }
    }

    return savedDocs;
  } catch (error) {
    console.error("[NEWS ENGINE ERROR]: Failed to fetch/store news:", error);
    return [];
  }
};

/**
 * Controller: Get Past 24-Hour News
 */
export const getNewsController = async (req, res) => {
  try {
    const { category } = req.query;
    const past24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const query = {
      createdAt: { $gte: past24Hours }
    };

    if (category && category !== "All") {
      query.category = category;
    }

    const newsList = await News.find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json(newsList);
  } catch (error) {
    console.error("Get news controller error:", error);
    return res.status(500).json({ message: "Internal server error fetching news" });
  }
};

/**
 * Controller: Manual Sync Endpoint
 */
export const syncNewsController = async (req, res) => {
  try {
    const newlySaved = await fetchAndStoreNews();
    return res.status(200).json({
      message: `News sync triggered. Ingested ${newlySaved.length} new articles.`,
      articles: newlySaved
    });
  } catch (error) {
    return res.status(500).json({ message: "Error triggering news sync" });
  }
};

/**
 * Controller: Toggle Bookmark News Article
 */
export const toggleBookmarkNewsController = async (req, res) => {
  try {
    const userId = req.user.id;
    const { newsId } = req.params;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const strNewsId = String(newsId);
    const existingIndex = user.bookmarkedNews.findIndex(b => {
      if (!b) return false;
      const bNewsId = String(b.newsId || '');
      const bSubId = String(b._id || '');
      return bNewsId === strNewsId || bSubId === strNewsId;
    });

    if (existingIndex > -1) {
      // Remove bookmark permanently from MongoDB
      user.bookmarkedNews.splice(existingIndex, 1);
      await user.save();
      console.log(`[BOOKMARK DELETED FROM MONGO]: News bookmark '${strNewsId}' removed from user '${userId}' in MongoDB.`);
      return res.status(200).json({
        message: "News bookmark removed",
        bookmarkedNews: user.bookmarkedNews
      });
    } else {
      // Find original news document to embed permanently
      let newsItem = await News.findById(newsId);
      if (!newsItem) {
        return res.status(404).json({ message: "News article not found" });
      }

      user.bookmarkedNews.push({
        newsId: String(newsItem._id),
        title: newsItem.title,
        description: newsItem.description,
        aiSummary: newsItem.aiSummary || "",
        url: newsItem.url,
        source: newsItem.source,
        category: newsItem.category,
        publishedAt: newsItem.publishedAt || newsItem.createdAt,
        savedAt: new Date()
      });

      await user.save();
      console.log(`[BOOKMARK ADDED TO MONGO]: News bookmark '${strNewsId}' saved to user '${userId}' in MongoDB.`);
      return res.status(200).json({
        message: "News article permanently bookmarked",
        bookmarkedNews: user.bookmarkedNews
      });
    }
  } catch (error) {
    console.error("Bookmark news error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getBookmarkedNewsController = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const formatted = await Promise.all(
      (user.bookmarkedNews || []).map(async (b) => {
        // If embedded full object exists with title
        if (b && b.title) {
          return {
            _id: b.newsId || b._id,
            title: b.title,
            description: b.description,
            aiSummary: b.aiSummary || "",
            url: b.url,
            source: b.source,
            category: b.category,
            publishedAt: b.publishedAt,
            createdAt: b.savedAt || b.publishedAt
          };
        }

        // Fallback for legacy ObjectId bookmarks
        const targetId = typeof b === "object" ? (b.newsId || b._id) : b;
        if (targetId) {
          const originalNews = await News.findById(targetId);
          if (originalNews) {
            return {
              _id: String(originalNews._id),
              title: originalNews.title,
              description: originalNews.description,
              aiSummary: originalNews.aiSummary || "",
              url: originalNews.url,
              source: originalNews.source,
              category: originalNews.category,
              publishedAt: originalNews.publishedAt || originalNews.createdAt,
              createdAt: originalNews.createdAt
            };
          }
        }
        return null;
      })
    );

    const validBookmarks = formatted.filter(Boolean);
    return res.status(200).json(validBookmarks);
  } catch (error) {
    console.error("Get bookmarked news error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};


// generateGroqAISummary is imported from gen_ai module

/**
 * Controller: On-Demand AI Summarization Endpoint via Groq Llama-3.3-70B
 */
export const summarizeNewsController = async (req, res) => {
  try {
    const { newsId } = req.params;

    // First check in main News collection
    let news = await News.findById(newsId);
    let isUserBookmark = false;
    let targetUser = null;

    if (!news && req.user) {
      // Check in user's embedded bookmarkedNews
      targetUser = await User.findById(req.user.id);
      if (targetUser) {
        const found = targetUser.bookmarkedNews.find(b => String(b.newsId || b._id) === String(newsId));
        if (found) {
          isUserBookmark = true;
          news = found;
        }
      }
    }

    if (!news) return res.status(404).json({ message: "News article not found" });

    // Check if aiSummary is already cached in MongoDB
    if (news.aiSummary && news.aiSummary.trim().length > 0) {
      return res.status(200).json({
        message: "Loaded from cache",
        news
      });
    }

    // Call Groq API with llama-3.3-70b-versatile
    const summary = await generateGroqAISummary(news.title, news.description);

    if (isUserBookmark && targetUser) {
      const foundIndex = targetUser.bookmarkedNews.findIndex(b => String(b.newsId || b._id) === String(newsId));
      if (foundIndex > -1) {
        targetUser.bookmarkedNews[foundIndex].aiSummary = summary;
        await targetUser.save();
      }
    } else {
      news.aiSummary = summary;
      await news.save();
    }

    return res.status(200).json({
      message: "Groq Llama-3.3-70B summary generated successfully",
      news: {
        _id: news._id || news.newsId,
        title: news.title,
        description: news.description,
        aiSummary: summary,
        url: news.url,
        source: news.source,
        category: news.category,
        publishedAt: news.publishedAt
      }
    });
  } catch (error) {
    console.error("Summarize news error:", error);
    return res.status(500).json({ message: "Internal server error generating summary" });
  }
};

/**
 * Controller: Delete AI Summary from BlinkNews
 */
export const deleteSummaryController = async (req, res) => {
  try {
    const { newsId } = req.params;

    const news = await News.findById(newsId);
    if (news) {
      news.aiSummary = "";
      await news.save();
    }

    if (req.user) {
      const user = await User.findById(req.user.id);
      if (user) {
        const foundIndex = user.bookmarkedNews.findIndex(b => String(b.newsId || b._id) === String(newsId));
        if (foundIndex > -1) {
          user.bookmarkedNews[foundIndex].aiSummary = "";
          await user.save();
        }
      }
    }

    return res.status(200).json({ message: "AI summary removed from BlinkNews" });
  } catch (error) {
    console.error("Delete summary error:", error);
    return res.status(500).json({ message: "Internal server error deleting summary" });
  }
};

/**
 * Controller: Fetch All Summarized News Articles for BlinkNews Tab
 */
export const getBlinkNewsController = async (req, res) => {
  try {
    const { category } = req.query;

    const query = {
      aiSummary: { $exists: true, $ne: "", $type: "string" }
    };

    if (category && category !== "All") {
      query.category = category;
    }

    // Fetch from public News collection
    const publicBlinkNews = await News.find(query).sort({ updatedAt: -1 }).limit(50);
    const blinkList = publicBlinkNews.filter(item => item.aiSummary && item.aiSummary.trim().length > 0);

    // Also include user's bookmarked news that have non-empty aiSummary
    if (req.user) {
      const user = await User.findById(req.user.id);
      if (user && user.bookmarkedNews) {
        user.bookmarkedNews.forEach(b => {
          if (b.aiSummary && b.aiSummary.trim().length > 0) {
            const exists = blinkList.some(item => String(item._id || item.newsId) === String(b.newsId || b._id));
            if (!exists) {
              blinkList.push({
                _id: b.newsId || b._id,
                title: b.title,
                description: b.description,
                aiSummary: b.aiSummary,
                url: b.url,
                source: b.source,
                category: b.category,
                publishedAt: b.publishedAt || b.savedAt,
                createdAt: b.savedAt || b.publishedAt
              });
            }
          }
        });
      }
    }

    // Strict safety filter: ONLY return items that have a valid non-empty AI summary
    const finalBlinkList = blinkList.filter(item => item.aiSummary && item.aiSummary.trim().length > 0);

    return res.status(200).json(finalBlinkList);
  } catch (error) {
    console.error("Get BlinkNews error:", error);
    return res.status(500).json({ message: "Internal server error fetching BlinkNews" });
  }
};


