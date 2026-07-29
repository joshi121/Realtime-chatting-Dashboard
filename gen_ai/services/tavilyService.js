import { TAVILY_PARSER_PROMPT } from "../prompts/prompts.js";

/**
 * Stage 2 + 3: Execute Tavily search and parse tickers from web results
 */
export const discoverIndustryTitans = async (primarySector = "Market", secondarySectors = [], affectedTickers = [], newsTitle = "", searchQuery = "") => {

  // If Groq Pass 1 already extracted specific tickers with high confidence (5+), use those directly
  if (Array.isArray(affectedTickers) && affectedTickers.length >= 5) {
    console.log("[TAVILY SERVICE]: Groq extracted enough direct tickers, skipping web search:", affectedTickers.map(t => t.ticker));
    return affectedTickers.slice(0, 5).map(t => ({
      ticker: (t.ticker || "STK").toUpperCase(),
      name: t.name || t.ticker,
      orderType: t.orderType || "First-Order (Direct)"
    }));
  }

  const tavilyKey = process.env.TAVILY_API_KEY;

  // Build the search query (use Groq-generated one if available, else build from sectors)
  const effectiveQuery = searchQuery ||
    `top publicly listed traded companies distributors aggregators rivals stocks tickers in ${primarySector} ${secondarySectors.slice(0, 2).join(" ")} related to: ${newsTitle}`;

  console.log(`\n==================================================`);
  console.log(`[TAVILY STEP 2: DISCOVERY SEARCH]`);
  console.log(`Query: "${effectiveQuery}"`);
  console.log(`==================================================`);

  // Stage 2: Live Tavily Web Search
  if (tavilyKey) {
    try {
      const tavilyRes = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: tavilyKey,
          query: effectiveQuery,
          max_results: 8,
          search_depth: "basic"
        })
      });

      if (tavilyRes.ok) {
        const tavilyData = await tavilyRes.json();
        const rawContent = (tavilyData.results || [])
          .map(r => `${r.title} ${r.content}`)
          .join("\n")
          .substring(0, 3000); // cap to avoid token overflow

        console.log(`[TAVILY RAW RESULTS LENGTH]: ${rawContent.length} chars of content retrieved.`);

        if (rawContent.length > 100) {
          // Stage 3: Groq Pass 1.5 — parse Tavily web content into clean ticker list
          const groqKey = process.env.GROQ_API_KEY || process.env.GROQ_API_KEY_1;
          if (groqKey) {
            console.log(`[GROQ PASS 1.5 (Tavily Parser) INPUT]: Submitting raw web contents to Llama 3.1 8B...`);
            const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${groqKey}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                model: "llama-3.1-8b-instant",
                response_format: { type: "json_object" },
                messages: [
                  {
                    role: "system",
                    content: TAVILY_PARSER_PROMPT
                  },
                  {
                    role: "user",
                    content: `News Domain: ${primarySector} — ${newsTitle}\n\nWeb Search Results:\n${rawContent}`
                  }
                ],
                max_tokens: 400,
                temperature: 0.1
              })
            });

            if (groqRes.ok) {
              const groqData = await groqRes.json();
              const raw = groqData?.choices?.[0]?.message?.content?.trim().replace(/```json|```/g, "") || "{}";
              const parsedObj = JSON.parse(raw);
              const parsed = parsedObj.tickers || [];
              if (Array.isArray(parsed)) {
                // Filter out blacklisted non-tickers like CHINA, BSE, NSE
                const blacklist = ["CHINA", "INDIA", "USA", "UK", "GERMANY", "JAPAN", "RUSSIA", "BSE", "NSE", "NYSE", "NASDAQ", "INDEX", "NIFTY", "SENSEX", "SPX"];
                const clean = parsed.filter(t => t && t.ticker && !blacklist.includes(t.ticker.trim().toUpperCase()));
                console.log(`[GROQ PASS 1.5 (Tavily Parser) OUTPUT]:`, JSON.stringify(clean, null, 2));
                if (clean.length >= 1) {
                  return clean.slice(0, 5);
                }
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn("[TAVILY SEARCH WARNING]:", err.message);
    }
  }

  // Generalized fallback
  console.log(`[TAVILY + GROQ PARSE FAIL]: No tickers discovered from Tavily search. Returning empty array.`);
  return [];
};
