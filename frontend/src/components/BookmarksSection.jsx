import React, { useState, useEffect } from "react";
import { getBookmarks, toggleBookmark, summarizeNews } from "../services/newsService.js";
import { analyzeStock } from "../services/stockService.js";

const BookmarksSection = () => {
  const [bookmarkedNews, setBookmarkedNews] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchBookmarkedNews = async () => {
    try {
      setLoading(true);
      const res = await getBookmarks();
      setBookmarkedNews(res.data || []);
    } catch (err) {
      console.error("Error fetching bookmarked news:", err);
    } finally {
      setLoading(false);
    }
  };

  const removeNewsBookmark = async (newsId) => {
    try {
      await toggleBookmark(newsId);
      setBookmarkedNews((prev) => prev.filter((n) => n._id !== newsId));
    } catch (err) {
      console.error("Error deleting news bookmark:", err);
    }
  };

  useEffect(() => {
    fetchBookmarkedNews();
  }, []);

  const formatTime = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const [summarizingId, setSummarizingId] = useState(null);
  const [analyzingStockId, setAnalyzingStockId] = useState(null);

  const handleGenerateSummary = async (e, newsId) => {
    e.stopPropagation();
    try {
      setSummarizingId(newsId);
      const res = await summarizeNews(newsId);
      const updatedDoc = res.data.news;

      setBookmarkedNews((prev) =>
        prev.map((n) => (n._id === newsId ? { ...n, aiSummary: updatedDoc.aiSummary } : n))
      );
    } catch (err) {
      console.error("Error generating AI summary in bookmarks:", err);
    } finally {
      setSummarizingId(null);
    }
  };

  const handleAnalyzeStockImpact = async (e, newsId) => {
    e.stopPropagation();
    try {
      setAnalyzingStockId(newsId);
      const res = await analyzeStock(newsId);
      const updatedAnalysis = res.data.stockAnalysis;

      setBookmarkedNews((prev) =>
        prev.map((n) => (n._id === newsId ? { ...n, stockAnalysis: updatedAnalysis } : n))
      );
    } catch (err) {
      console.error("Error analyzing stock impact in bookmarks:", err);
    } finally {
      setAnalyzingStockId(null);
    }
  };

  return (
    <div className="flex-1 bg-slate-50 p-6 overflow-y-auto min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <span>🔖</span> Bookmarked News Articles
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Your saved collection of market & global news stories. Deleting a bookmark here removes it from this section.
          </p>
        </div>
        <span className="text-xs font-bold bg-amber-100 text-amber-800 px-3 py-1 rounded-full border border-amber-200">
          {bookmarkedNews.length} Bookmarked
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64 text-slate-400 text-xs">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600 mb-2"></div>
        </div>
      ) : bookmarkedNews.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center border border-slate-200 shadow-sm">
          <p className="text-sm font-semibold text-slate-600">No bookmarked news articles saved yet.</p>
          <p className="text-xs text-slate-400 mt-1">
            Click the 🔖 bookmark icon on any news card in the 24h News Feed tab to save it here!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {bookmarkedNews.map((news) => {
            const isSummarizing = summarizingId === news._id;
            return (
              <div
                key={news._id}
                className="bg-white rounded-xl p-4 border border-amber-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-100 text-emerald-800 border-emerald-300">
                      {news.category || "News"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-medium text-slate-400 mr-1">
                        {formatTime(news.publishedAt || news.createdAt)}
                      </span>
                      <button
                        onClick={(e) => handleGenerateSummary(e, news._id)}
                        disabled={isSummarizing}
                        className={`p-1 rounded-md transition-all text-xs flex items-center justify-center ${
                          news.aiSummary
                            ? "bg-blue-100 text-blue-700 font-bold shadow-inner"
                            : "bg-amber-50 text-amber-600 hover:bg-amber-100 border border-amber-200"
                        } disabled:opacity-50`}
                        title="AI Summary"
                      >
                        {isSummarizing ? "⏳" : "⚡"}
                      </button>

                      {/* Stock Impact & Quant Radar Button (Hover: Stock Trajectory Analysis) */}
                      <button
                        onClick={(e) => handleAnalyzeStockImpact(e, news._id)}
                        disabled={analyzingStockId === news._id}
                        className={`p-1 rounded-md transition-all text-xs flex items-center justify-center ${
                          news.stockAnalysis && news.stockAnalysis.analyzedAt
                            ? "bg-emerald-100 text-emerald-800 font-bold shadow-inner"
                            : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200"
                        } disabled:opacity-50`}
                        title="Stock Trajectory & HFT Quant Analysis"
                      >
                        {analyzingStockId === news._id ? "⏳" : "📊"}
                      </button>

                      {/* Interactive Bookmark Button (Clicking unbookmarks and removes from User DB) */}
                      <button
                        onClick={() => removeNewsBookmark(news._id)}
                        className="p-1 rounded-md transition-all text-xs flex items-center justify-center bg-amber-100 text-amber-700 font-bold shadow-inner hover:bg-rose-100 hover:text-rose-700"
                        title="Remove Bookmark"
                      >
                        🔖
                      </button>
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-slate-800 leading-snug mb-2">
                    {news.title}
                  </h3>

                  {news.aiSummary ? (
                    <div className="bg-blue-50 p-2.5 rounded-lg border border-blue-200 mb-3 text-xs leading-relaxed text-blue-950 font-medium">
                      <span className="text-[10px] font-bold text-blue-700 uppercase block mb-1 tracking-wider">
                        ⚡ 70-80 Word AI Executive Briefing (Groq Llama-3.3-70B):
                      </span>
                      {news.aiSummary}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-3">
                      {news.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <button
                    onClick={() => removeNewsBookmark(news._id)}
                    className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1 hover:bg-rose-50 px-2.5 py-1 rounded transition-colors"
                  >
                    🗑️ Remove Bookmark
                  </button>
                  <a
                    href={news.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                  >
                    Read Source ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BookmarksSection;
