import { fetchAndStoreNews } from "../controllers/newsControllor.js";

export const startNewsSyncScheduler = (isConnected) => {
  if (!isConnected) {
    console.warn("⚠️ [SCHEDULER WARNING]: Cannot start background news sync without database connection.");
    return;
  }

  console.log("⏰ [SCHEDULER]: Background news sync scheduler initialized (every 1 minute).");

  setInterval(async () => {
    try {
      console.log("🔄 [SCHEDULER]: Auto-fetching Google RSS news feed...");
      await fetchAndStoreNews();
    } catch (e) {
      console.error("⚠️ [SCHEDULER ERROR]: Failed background news sync:", e.message);
    }
  }, 1 * 60 * 1000); // 1 minute
};
