/**
 * High-Frequency Quantitative Financial Engine (7 Math Models)
 */

/**
 * 1. Stock Exposure Index (SEI)
 * Scales AI Impact Severity (%) by individual stock Beta volatility and Sentiment (-1 to +1)
 */
export const calculateSEI = (severityRating, beta, sentimentScore) => {
  const severityFraction = Math.max(0, Math.min(100, severityRating || 50)) / 100;
  const safeBeta = Math.max(0.2, beta || 1.0);
  const safeSentiment = Math.max(-1, Math.min(1, sentimentScore || 0));

  return parseFloat((severityFraction * safeBeta * safeSentiment * 100).toFixed(2));
};

/**
 * 2. Trend Alignment Index (TAI)
 * Measures percentage deviation of current price P from 50-day moving average (SMA50)
 */
export const calculateTAI = (currentPrice, sma50) => {
  if (!sma50 || sma50 === 0 || !currentPrice) return 0;
  const tai = ((currentPrice - sma50) / sma50) * 100;
  return parseFloat(tai.toFixed(2));
};

/**
 * 3. Relative Strength Index (RSI) Context Score
 * Evaluates overbought (>70) vs oversold (<30) risk factors
 */
export const calculateRSIContext = (rsi) => {
  if (!rsi) return 0;
  if (rsi > 70) return -15; // Overbought risk pull-back penalty
  if (rsi < 30) return +15;  // Oversold oversold bounce reward
  return 0;
};

/**
 * 4. Compound Market Impact Score (CMIS)
 * Blends SEI (45%), TAI (35%), and RSI Context (20%) into a normalized -100 to +100 score
 */
export const calculateCMIS = (sei, tai, rsiContext) => {
  const rawCMIS = (sei * 0.45) + (tai * 0.35) + (rsiContext * 0.20);
  const clampedCMIS = Math.max(-100, Math.min(100, rawCMIS));
  return parseFloat(clampedCMIS.toFixed(2));
};

/**
 * 5. Projected Price Trajectory Drift (Delta P)
 * Estimates absolute ($) and percentage (%) price target movement based on CMIS and Beta
 */
export const calculatePriceDrift = (currentPrice, cmis, beta) => {
  const price = currentPrice || 100;
  const safeBeta = Math.max(0.2, beta || 1.0);

  const percentDrift = (cmis / 100) * (safeBeta * 3.5);
  const dollarDrift = price * (percentDrift / 100);

  return {
    dollarDrift: parseFloat(dollarDrift.toFixed(2)),
    percentDrift: parseFloat(percentDrift.toFixed(2))
  };
};

/**
 * 6. Trajectory Classification Engine
 */
export const classifyTrajectory = (cmis) => {
  if (cmis >= 35) return "BULLISH_SURGE";
  if (cmis <= -35) return "BEARISH_DIP";
  return "NEUTRAL_HOLD";
};

/**
 * 8. Realized Trajectory Verification Engine (Post-News Release Baseline vs Current Live Price)
 */
export const verifyRealizedTrajectory = (currentPrice, publishedPriceBaseline, trajectory, isHistorical = false, percentDrift = 0) => {
  const pCurrent = currentPrice || 100;
  const pBase = publishedPriceBaseline || pCurrent;
  const dollarChange = pCurrent - pBase;
  const percentChange = pBase > 0 ? ((pCurrent - pBase) / pBase) * 100 : 0;

  let isAccurate = false;
  if (isHistorical) {
    // Directional check: predicted green (positive drift) vs actual red (negative return) is divergent
    const hasDirectionMismatch = (percentDrift > 0.05 && percentChange < -0.05) || (percentDrift < -0.05 && percentChange > 0.05);

    if (hasDirectionMismatch) {
      isAccurate = false;
    } else {
      if (trajectory === "BULLISH_SURGE" && percentChange > 0.2) isAccurate = true;
      else if (trajectory === "BEARISH_DIP" && percentChange < -0.2) isAccurate = true;
      else if (trajectory === "NEUTRAL_HOLD" && Math.abs(percentChange) <= 1.5) isAccurate = true;
    }
  }

  return {
    publishedPriceBaseline: parseFloat(pBase.toFixed(2)),
    realizedDollarChange: isHistorical ? parseFloat(dollarChange.toFixed(2)) : null,
    realizedPercentChange: isHistorical ? parseFloat(percentChange.toFixed(2)) : null,
    isAccurate,
    isRealtimeVerified: isHistorical,
    verificationStatus: isHistorical 
      ? (isAccurate ? "ACCURATE_MATCH" : "MARKET_DIVERGENT")
      : "PENDING_VERIFICATION"
  };
};

/**
 * 7. Complete HFT Quant Pipeline Runner for a Stock Ticker
 */
export const runQuantAnalysisPipeline = ({
  ticker,
  companyName,
  severityRating,
  sentimentScore,
  currentPrice,
  publishedPriceBaseline,
  beta,
  volume,
  fiftyTwoWeekHigh,
  fiftyTwoWeekLow,
  sma50,
  sma200,
  rsi = 50,
  orderType = "First-Order (Direct)",
  isHistorical = false
}) => {
  const sei = calculateSEI(severityRating, beta, sentimentScore);
  const tai = calculateTAI(currentPrice, sma50);
  const rsiCtx = calculateRSIContext(rsi);
  const cmis = calculateCMIS(sei, tai, rsiCtx);
  const drift = calculatePriceDrift(currentPrice, cmis, beta);
  const trajectory = classifyTrajectory(cmis);
  const verification = verifyRealizedTrajectory(currentPrice, publishedPriceBaseline, trajectory, isHistorical, drift.percentDrift);

  return {
    ticker,
    companyName: companyName || ticker,
    currentPrice: parseFloat((currentPrice || 0).toFixed(2)),
    publishedPriceBaseline: verification.publishedPriceBaseline,
    realizedDollarChange: verification.realizedDollarChange,
    realizedPercentChange: verification.realizedPercentChange,
    isAccurate: verification.isAccurate,
    isRealtimeVerified: verification.isRealtimeVerified,
    verificationStatus: verification.verificationStatus,
    beta: parseFloat((beta || 1.0).toFixed(2)),
    volume: volume || 0,
    fiftyTwoWeekHigh: parseFloat((fiftyTwoWeekHigh || 0).toFixed(2)),
    fiftyTwoWeekLow: parseFloat((fiftyTwoWeekLow || 0).toFixed(2)),
    sma50: parseFloat((sma50 || 0).toFixed(2)),
    sma200: parseFloat((sma200 || 0).toFixed(2)),
    sei,
    tai,
    rsi,
    cmis,
    priceDrift: drift.dollarDrift,
    percentDrift: drift.percentDrift,
    trajectory,
    orderType
  };
};
