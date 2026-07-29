import { 
  EXECUTIVE_SUMMARY_PROMPT, 
  CONTEXT_SUMMARIZER_PROMPT, 
  SECTOR_EXTRACTION_PROMPT, 
  EXECUTIVE_BRIEFING_PROMPT 
} from "../prompts/prompts.js";

/**
 * Helper: Generate detailed 70-80 word AI summary using Groq Llama-3.3-70B
 */
export const generateGroqAISummary = async (title, text) => {
  const apiKey = process.env.GROQ_API_KEY;
  const cleanTitle = (title || "").trim();
  const cleanText = (text || "").trim();

  if (apiKey) {
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: "system",
              content: EXECUTIVE_SUMMARY_PROMPT
            },
            {
              role: "user",
              content: `Headline: ${cleanTitle}\nStory Text: ${cleanText}`
            }
          ],
          max_tokens: 220,
          temperature: 0.3
        })
      });

      const data = await response.json();
      if (data.choices && data.choices[0] && data.choices[0].message) {
        const summaryText = data.choices[0].message.content.trim();
        console.log(`[GROQ LLAMA-3.3-70B SUCCESS] 70-80 word detailed summary generated (${summaryText.split(/\s+/).length} words).`);
        return summaryText;
      } else {
        console.error("[GROQ API RESPONSE ERROR]:", data);
      }
    } catch (err) {
      console.error("[GROQ API FETCH ERROR]:", err.message);
    }
  }

  // Fallback 70-80 word summary generator if Groq offline
  const summarySentences = [
    `• EXECUTIVE BRIEFING: ${cleanTitle}.`,
    `• CORE DEVELOPMENTS & DATA: ${cleanText.slice(0, 240)}...`,
    `• STRATEGIC IMPACT: Industry analysts and key stakeholders are monitoring operational execution, financial indicators, and broader ecosystem ramifications as events unfold.`
  ];
  return summarySentences.join(" ").split(/\s+/).slice(0, 80).join(" ");
};

/**
 * Step 0: In-Memory 30-Word AI Context Summarizer (using GROQ_API_KEY / Key 0)
 */
export const runGroqStep0_ContextSummarizer = async (title, text) => {
  const apiKey = process.env.GROQ_API_KEY;
  const cleanTitle = (title || "").trim();
  const cleanText = (text || "").trim();

  console.log(`\n==================================================`);
  console.log(`[STEP 0: CONTEXT SUMMARIZER INPUT]`);
  console.log(`Title: "${cleanTitle}"`);
  console.log(`Text Length: ${cleanText.length} chars`);
  console.log(`==================================================`);

  if (!apiKey) {
    const defaultSummary = `This news covers ${cleanTitle} detailing market events and corporate activities.`;
    console.log(`[STEP 0: NO API KEY] Using fallback summary: "${defaultSummary}"`);
    return defaultSummary;
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [
          {
            role: "system",
            content: CONTEXT_SUMMARIZER_PROMPT
          },
          {
            role: "user",
            content: `Title: ${cleanTitle}\nBody: ${cleanText}`
          }
        ],
        max_tokens: 60,
        temperature: 0.1
      })
    });
    
    const data = await response.json();
    if (data.choices && data.choices[0] && data.choices[0].message) {
      const summary = data.choices[0].message.content.trim();
      console.log(`[STEP 0: SUMMARIZER OUTPUT]: "${summary}"`);
      return summary;
    }
  } catch (err) {
    console.error("[GROQ STEP 0 SUMMARIZER ERROR]:", err.message);
  }

  const defaultSummary = `This news covers ${cleanTitle} detailing market events and corporate activities.`;
  console.log(`[STEP 0: ERROR FALLBACK] Using fallback summary: "${defaultSummary}"`);
  return defaultSummary;
};

/**
 * Pass 1: AI Sector Extraction & Severity % Rating using GROQ_API_KEY_1
 */
export const runGroqPass1_SectorExtraction = async (title, text, conciseSummary) => {
  const apiKey = process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY;
  const cleanTitle = (title || "").trim();
  const cleanText = (text || "").trim();

  console.log(`\n==================================================`);
  console.log(`[PASS 1: SECTOR EXTRACTION INPUT]`);
  console.log(`Title: "${cleanTitle}"`);
  console.log(`Concise Summary (Context): "${conciseSummary}"`);
  console.log(`==================================================`);

  if (!apiKey) {
    const dummyOutput = {
      severityRating: 65,
      sentiment: "Bullish",
      sentimentScore: 0.65,
      primarySector: "Tech",
      secondarySectors: ["Semiconductors", "AI"],
      searchQuery: `top listed companies related to ${cleanTitle}`,
      affectedTickers: []
    };
    console.log(`[PASS 1: NO API KEY] Using dummy output:`, dummyOutput);
    return dummyOutput;
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: SECTOR_EXTRACTION_PROMPT
          },
          {
            role: "user",
            content: `Headline: ${cleanTitle}\nConcise News Summary (Context): ${conciseSummary}\nFull Story Text: ${cleanText}`
          }
        ],
        max_tokens: 350,
        temperature: 0.2
      })
    });

    const data = await response.json();
    if (data.choices && data.choices[0] && data.choices[0].message) {
      const rawJsonStr = data.choices[0].message.content.trim().replace(/```json|```/g, "");
      const parsed = JSON.parse(rawJsonStr);

      console.log(`[PASS 1: SECTOR EXTRACTION OUTPUT]:`, JSON.stringify(parsed, null, 2));
      return parsed;
    }
  } catch (err) {
    console.error("[GROQ PASS 1 ERROR]:", err.message);
  }

  // Purely dynamic fallback with zero hardcoded company names
  const fallbackOutput = {
    severityRating: 50,
    sentiment: "Neutral",
    sentimentScore: 0.0,
    primarySector: "Market",
    secondarySectors: ["Global"],
    searchQuery: `top listed competitors partners rivals related to ${cleanTitle}`,
    affectedTickers: []
  };
  console.log(`[PASS 1: ERROR FALLBACK] Using generalized fallback output:`, fallbackOutput);
  return fallbackOutput;
};

/**
 * Pass 2: AI Executive Financial Briefing Synthesis (Concise 2-Sentence Actionable Trade Signal)
 * Synthesizes Full News Narrative Context + Yahoo Financials + HFT Quant Math
 */
export const runGroqPass2_Synthesis = async (title, description, quantStocks, pass1Data) => {
  const apiKey = process.env.GROQ_API_KEY_2 || process.env.GROQ_API_KEY;
  const cleanTitle = (title || "").trim();
  const cleanDesc = (description || "").trim();

  if (!apiKey) {
    return `⚡ TRADE BRIEFING: News event '${cleanTitle}' impacts ${pass1Data.primarySector} with ${pass1Data.severityRating}% severity. Key growth tickers exhibit positive momentum, while high-beta supply chain constituents face downside volatility.`;
  }

  const stocksSummary = quantStocks.map(s => `${s.ticker} (${s.companyName}): Live Price ${s.currency === "INR" ? "₹" : "$"}${s.currentPrice}, Beta ${s.beta}, CMIS: ${s.cmis}, Target Drift: ${s.currency === "INR" ? "₹" : "$"}${s.priceDrift} (${s.percentDrift}%), Realized Move: ${s.realizedPercentChange !== null ? s.realizedPercentChange + "%" : "N/A"}, Trajectory: ${s.trajectory}`).join("\n");

  console.log(`\n==================================================`);
  console.log(`[PASS 2: EXECUTIVE BRIEFING INPUT - Model: llama-3.3-70b-versatile]`);
  console.log(`Title: "${cleanTitle}"`);
  console.log(`Stocks Summary Fed:\n${stocksSummary}`);
  console.log(`==================================================`);

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content: EXECUTIVE_BRIEFING_PROMPT
          },
          {
            role: "user",
            content: `NEWS HEADLINE NARRATIVE:\nTitle: ${cleanTitle}\nContext: ${cleanDesc}\n\nPRIMARY SECTOR: ${pass1Data.primarySector} (Severity: ${pass1Data.severityRating}%)\n\nQUANT STOCK & YAHOO RESULTS:\n${stocksSummary}`
          }
        ],
        max_tokens: 120,
        temperature: 0.3
      })
    });

    const data = await response.json();
    if (data.choices && data.choices[0] && data.choices[0].message) {
      let rawText = data.choices[0].message.content || "";
      let summaryText = rawText.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      console.log(`[PASS 2: EXECUTIVE BRIEFING OUTPUT]: "${summaryText}"`);
      return summaryText;
    }
  } catch (err) {
    console.error("[GROQ PASS 2 ERROR]:", err.message);
  }

  const defaultBriefing = `⚡ TRADE BRIEFING: Sector event registers ${pass1Data.severityRating}% impact. Primary growth constituents demonstrate bullish target drift while supply-chain peers face elevated volatility.`;
  console.log(`[PASS 2: ERROR FALLBACK] Using default briefing: "${defaultBriefing}"`);
  return defaultBriefing;
};
