import React, { useState, useEffect } from "react";
import { getHighlights, toggleHighlight } from "../services/messageService.js";

const HighlightedSection = ({ currentUserId }) => {
  const [highlights, setHighlights] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchHighlights = async () => {
    try {
      setLoading(true);
      const res = await getHighlights();
      setHighlights(res.data || []);
    } catch (err) {
      console.error("Error fetching highlighted messages:", err);
    } finally {
      setLoading(false);
    }
  };

  const removeHighlight = async (messageId) => {
    try {
      await toggleHighlight(messageId);
      setHighlights((prev) => prev.filter((h) => h._id !== messageId));
    } catch (err) {
      console.error("Error toggling highlight:", err);
    }
  };

  useEffect(() => {
    fetchHighlights();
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

  return (
    <div className="flex-1 bg-slate-50 p-6 overflow-y-auto min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <span>🌟</span> Highlighted Messages
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Key conversation takeaways showing sender, recipient, timestamp, and message content.
          </p>
        </div>
        <span className="text-xs font-bold bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full border border-yellow-300">
          {highlights.length} Highlighted
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64 text-slate-400 text-xs">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-yellow-500 mb-2"></div>
        </div>
      ) : highlights.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center border border-slate-200 shadow-sm">
          <p className="text-sm font-semibold text-slate-600">No highlighted messages found.</p>
          <p className="text-xs text-slate-400 mt-1">
            Click the 🌟 Star icon on any message card in the Home feed to highlight it!
          </p>
        </div>
      ) : (
        <div className="space-y-4 max-w-4xl mx-auto">
          {highlights.map((msg) => {
            const senderName = msg.senderId?.name || "User";
            const receiverName = msg.receiverId?.name || "User";

            return (
              <div
                key={msg._id}
                className="bg-yellow-50/80 border-2 border-yellow-300 rounded-xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                {/* Header Metadata: From, To, Timestamp */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-yellow-200 pb-2.5 mb-3 text-xs">
                  <div className="flex items-center gap-3 font-semibold text-slate-800">
                    <span className="bg-blue-100 text-blue-900 px-2 py-0.5 rounded border border-blue-200">
                      From: <strong>{senderName}</strong>
                    </span>
                    <span className="bg-indigo-100 text-indigo-900 px-2 py-0.5 rounded border border-indigo-200">
                      To: <strong>{receiverName}</strong>
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    📅 {formatTime(msg.createdAt)}
                  </span>
                </div>

                {/* Whole Message */}
                <div className="bg-white p-3.5 rounded-lg border border-yellow-200 mb-3 shadow-inner">
                  <p className="text-xs text-slate-900 font-medium leading-relaxed break-words whitespace-pre-wrap">
                    {msg.message}
                  </p>
                </div>

                {/* Footer Action */}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold text-yellow-800 bg-yellow-200/80 px-2.5 py-0.5 rounded-full">
                    🌟 Featured Highlight
                  </span>
                  <button
                    onClick={() => removeHighlight(msg._id)}
                    className="text-xs text-slate-600 hover:text-slate-900 font-semibold flex items-center gap-1 hover:bg-yellow-200/60 px-2.5 py-1 rounded transition-colors"
                  >
                    ✖ Unhighlight
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default HighlightedSection;
