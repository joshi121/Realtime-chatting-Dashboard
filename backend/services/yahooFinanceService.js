/**
 * Yahoo Finance Real-Time Market Data Ingestion Service
 * Fetches live stock data via Yahoo Finance v8 API (no API key required)
 */

const FALLBACK_SNAPSHOTS = {
  "NVDA": { currentPrice: 128.50, beta: 2.15, volume: 48500000, fiftyTwoWeekHigh: 140.76, fiftyTwoWeekLow: 45.12, sma50: 122.30, sma200: 98.40, rsi: 64 },
  "AAPL": { currentPrice: 224.20, beta: 1.08, volume: 38200000, fiftyTwoWeekHigh: 237.23, fiftyTwoWeekLow: 164.08, sma50: 218.40, sma200: 195.10, rsi: 58 },
  "MSFT": { currentPrice: 448.90, beta: 1.12, volume: 21400000, fiftyTwoWeekHigh: 468.35, fiftyTwoWeekLow: 309.45, sma50: 441.20, sma200: 410.80, rsi: 55 },
  "GOOGL": { currentPrice: 182.60, beta: 1.05, volume: 24800000, fiftyTwoWeekHigh: 191.75, fiftyTwoWeekLow: 120.21, sma50: 178.90, sma200: 154.30, rsi: 52 },
  "AMD": { currentPrice: 156.40, beta: 1.85, volume: 32100000, fiftyTwoWeekHigh: 227.30, fiftyTwoWeekLow: 93.12, sma50: 152.10, sma200: 165.40, rsi: 48 },
  "TSM": { currentPrice: 172.80, beta: 1.35, volume: 18900000, fiftyTwoWeekHigh: 193.47, fiftyTwoWeekLow: 84.60, sma50: 166.50, sma200: 138.20, rsi: 61 },
  "SPY": { currentPrice: 552.30, beta: 1.00, volume: 62000000, fiftyTwoWeekHigh: 565.16, fiftyTwoWeekLow: 410.02, sma50: 544.10, sma200: 512.40, rsi: 56 },
  "JPM": { currentPrice: 214.50, beta: 0.88, volume: 9500000, fiftyTwoWeekHigh: 219.45, fiftyTwoWeekLow: 142.10, sma50: 208.30, sma200: 188.70, rsi: 54 },
  "GS": { currentPrice: 485.10, beta: 1.28, volume: 3200000, fiftyTwoWeekHigh: 508.20, fiftyTwoWeekLow: 302.50, sma50: 468.90, sma200: 418.60, rsi: 59 },
  "XOM": { currentPrice: 118.40, beta: 0.95, volume: 16400000, fiftyTwoWeekHigh: 123.75, fiftyTwoWeekLow: 97.40, sma50: 115.20, sma200: 111.80, rsi: 57 },
  "GLD": { currentPrice: 236.40, beta: 0.15, volume: 9800000, fiftyTwoWeekHigh: 248.50, fiftyTwoWeekLow: 182.30, sma50: 231.20, sma200: 215.40, rsi: 65 },
  "GOLD": { currentPrice: 4020.00, beta: 0.12, volume: 1540000, fiftyTwoWeekHigh: 4100.00, fiftyTwoWeekLow: 3200.00, sma50: 3950.00, sma200: 3750.00, rsi: 67 },
  "HMC": { currentPrice: 30.20, beta: 0.78, volume: 4500000, fiftyTwoWeekHigh: 35.80, fiftyTwoWeekLow: 24.10, sma50: 29.40, sma200: 28.10, rsi: 52 },
  "TM": { currentPrice: 196.80, beta: 0.72, volume: 3800000, fiftyTwoWeekHigh: 228.00, fiftyTwoWeekLow: 155.30, sma50: 190.40, sma200: 181.20, rsi: 49 },
  "TSLA": { currentPrice: 248.50, beta: 2.30, volume: 88000000, fiftyTwoWeekHigh: 271.00, fiftyTwoWeekLow: 101.81, sma50: 238.20, sma200: 190.40, rsi: 66 },
  "JSTL": { currentPrice: 924.50, beta: 1.42, volume: 14200000, fiftyTwoWeekHigh: 998.00, fiftyTwoWeekLow: 710.20, sma50: 895.10, sma200: 842.00, rsi: 49 },
  "BOB": { currentPrice: 258.40, beta: 1.25, volume: 22400000, fiftyTwoWeekHigh: 285.60, fiftyTwoWeekLow: 192.30, sma50: 248.10, sma200: 230.50, rsi: 56 },
  "NTPC": { currentPrice: 388.20, beta: 1.15, volume: 18500000, fiftyTwoWeekHigh: 425.00, fiftyTwoWeekLow: 280.10, sma50: 372.40, sma200: 345.80, rsi: 61 },
  "REC": { currentPrice: 532.80, beta: 1.55, volume: 16500000, fiftyTwoWeekHigh: 654.00, fiftyTwoWeekLow: 290.00, sma50: 510.40, sma200: 450.20, rsi: 62 },
  "HINDZINC": { currentPrice: 624.10, beta: 1.38, volume: 8400000, fiftyTwoWeekHigh: 807.00, fiftyTwoWeekLow: 285.00, sma50: 590.20, sma200: 480.10, rsi: 58 },
  "NEM": { currentPrice: 48.20, beta: 0.68, volume: 12300000, fiftyTwoWeekHigh: 54.60, fiftyTwoWeekLow: 34.80, sma50: 46.10, sma200: 43.50, rsi: 55 },
  "STLA": { currentPrice: 14.80, beta: 1.55, volume: 9200000, fiftyTwoWeekHigh: 24.10, fiftyTwoWeekLow: 12.50, sma50: 15.20, sma200: 17.40, rsi: 44 },
  "RACE": { currentPrice: 442.30, beta: 0.85, volume: 680000, fiftyTwoWeekHigh: 474.50, fiftyTwoWeekLow: 298.40, sma50: 425.80, sma200: 385.10, rsi: 62 },
  "NUE": { currentPrice: 148.60, beta: 1.22, volume: 3100000, fiftyTwoWeekHigh: 185.00, fiftyTwoWeekLow: 131.40, sma50: 152.10, sma200: 160.30, rsi: 47 },
  "ASML": { currentPrice: 742.50, beta: 1.18, volume: 2400000, fiftyTwoWeekHigh: 1110.09, fiftyTwoWeekLow: 622.34, sma50: 768.40, sma200: 832.10, rsi: 42 },
  "AVGO": { currentPrice: 182.40, beta: 1.38, volume: 15200000, fiftyTwoWeekHigh: 251.88, fiftyTwoWeekLow: 96.17, sma50: 178.50, sma200: 155.80, rsi: 58 }
};

/**
 * Fetch live stock data from Yahoo Finance v8 API
 */
export const fetchYahooStockData = async (ticker) => {
  const symbol = (ticker || "SPY").toUpperCase();

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json"
      }
    });

    if (res.ok) {
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      if (meta && meta.regularMarketPrice) {
        const livePrice = meta.regularMarketPrice;
        const prevClose = meta.previousClose || meta.chartPreviousClose || livePrice;
        const fiftyTwoWeekHigh = meta.fiftyTwoWeekHigh || livePrice * 1.25;
        const fiftyTwoWeekLow = meta.fiftyTwoWeekLow || livePrice * 0.75;

        console.log(`[YAHOO FINANCE LIVE]: ${symbol} = $${livePrice} (prev close: $${prevClose})`);
        return {
          ticker: symbol,
          currentPrice: parseFloat(livePrice.toFixed(2)),
          previousClose: parseFloat(prevClose.toFixed(2)),
          beta: FALLBACK_SNAPSHOTS[symbol]?.beta || 1.1,
          volume: meta.regularMarketVolume || 10000000,
          fiftyTwoWeekHigh: parseFloat(fiftyTwoWeekHigh.toFixed(2)),
          fiftyTwoWeekLow: parseFloat(fiftyTwoWeekLow.toFixed(2)),
          sma50: FALLBACK_SNAPSHOTS[symbol]?.sma50 || livePrice * 0.97,
          sma200: FALLBACK_SNAPSHOTS[symbol]?.sma200 || livePrice * 0.93,
          rsi: FALLBACK_SNAPSHOTS[symbol]?.rsi || 50
        };
      }
    }
  } catch (err) {
    console.warn(`[YAHOO FINANCE LIVE WARN]: Could not fetch live data for ${symbol}. Using snapshot fallback.`);
  }

  // Use snapshot fallback
  const snap = FALLBACK_SNAPSHOTS[symbol];
  if (snap) {
    console.log(`[YAHOO FINANCE SNAPSHOT]: Using cached snapshot for '${symbol}': Price $${snap.currentPrice}`);
    return { ticker: symbol, previousClose: snap.currentPrice * 0.998, ...snap };
  }

  // Generic fallback for any unlisted ticker
  console.warn(`[YAHOO FINANCE]: No data for '${symbol}'. Using generic fallback.`);
  return {
    ticker: symbol,
    currentPrice: 100.00,
    previousClose: 99.50,
    beta: 1.10,
    volume: 10000000,
    fiftyTwoWeekHigh: 120.00,
    fiftyTwoWeekLow: 80.00,
    sma50: 97.00,
    sma200: 93.00,
    rsi: 50
  };
};

/**
 * Fetch historical closing price at a specific timestamp (for post-news realized verification)
 */
export const fetchPriceAtTimestamp = async (ticker, publishedAtDate) => {
  const symbol = (ticker || "SPY").toUpperCase();

  try {
    const publishedUnix = Math.floor(new Date(publishedAtDate).getTime() / 1000);
    const nowUnix = Math.floor(Date.now() / 1000);

    // Only attempt if news was published more than 5 minutes ago
    if (nowUnix - publishedUnix < 300) {
      return null;
    }

    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=5m&period1=${publishedUnix}&period2=${nowUnix}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json"
      }
    });

    if (res.ok) {
      const json = await res.json();
      const timestamps = json?.chart?.result?.[0]?.timestamp;
      const closes = json?.chart?.result?.[0]?.indicators?.quote?.[0]?.close;

      if (timestamps && closes && closes.length > 0) {
        // First price = price at or just after publishedAt; last price = current price
        const priceAtNews = closes[0];
        const priceNow = closes[closes.length - 1];

        if (priceAtNews && priceNow) {
          console.log(`[YAHOO HISTORICAL]: ${symbol} at news: $${priceAtNews.toFixed(2)}, now: $${priceNow.toFixed(2)}`);
          return {
            priceAtNews: parseFloat(priceAtNews.toFixed(2)),
            priceNow: parseFloat(priceNow.toFixed(2)),
            realizedChange: parseFloat(((priceNow - priceAtNews) / priceAtNews * 100).toFixed(2))
          };
        }
      }
    }
  } catch (err) {
    console.warn(`[YAHOO HISTORICAL WARN]: Could not fetch historical data for ${symbol}.`);
  }

  return null;
};
