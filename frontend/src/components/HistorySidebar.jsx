import { useEffect, useState } from 'react';
import { X, Trash2, FileText, Link as LinkIcon, Upload, Clock, Loader2, History, MessageSquare, Video, Mic, Check } from 'lucide-react';;
import LENS_LABEL_MAP from './LensDashboard';


export default function HistorySidebar({
  isOpen,
  onClose,
  items,
  isLoading,
  activeHistoryId,
  onSelect,
  onDelete,
  onCompareSelected,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getSourceIcon = (type) => {
    if (type === 'youtube') return <Video className="w-4 h-4 text-red-500 shrink-0" />;
    if (type === 'podcast') return <Mic className="w-4 h-4 text-purple-600 shrink-0" />;
    if (type === 'url') return <LinkIcon className="w-4 h-4 text-blue-500 shrink-0" />;
    if (type === 'file') return <Upload className="w-4 h-4 text-purple-500 shrink-0" />;
    return <FileText className="w-4 h-4 text-emerald-500 shrink-0" />;
  };

  // Format ISO date string to a more readable format (e.g., "Jan 1, 2024, 12:34 PM")
  const formatDate = (isoString) => {
    try {
      return new Date(isoString).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  // Handle selection of history items for comparison (toggle helper)
  const toggleSelectId = (e, historyId) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      if (prev.includes(historyId)) return prev.filter((id) => id !== historyId);
      if (prev.length >= 5) return prev; // Cap at 5 documents
      return [...prev, historyId];
    });
  };


  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs" onClick={onClose}>
      <aside
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-800">Saved History</h2>
            <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
              {items.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            title="Close (Esc)"
            aria-label="Close history sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
              <p className="text-sm">Loading your history...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16 px-6">
              <p className="text-slate-700 font-semibold mb-1">No saved summaries yet</p>
              <p className="text-sm text-slate-500">
                Any text, URL, or document you analyze while signed in will appear here automatically.
              </p>
            </div>
          ) : (
            items.map((item, idx) => {
              const isActive = item.history_id === activeHistoryId;
              const msgCount = item.chat_history?.length || 0;

              return (
                <div
                  key={item.history_id}
                  onClick={() => onSelect(item)}
                  className={`group p-4 rounded-xl border cursor-pointer transition-all ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/30'
                      : 'border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => toggleSelectId(e, item.history_id)}
                        aria-label={`Select ${item.source_label || 'summary'} for comparison`}
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          selectedIds.includes(item.history_id)
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-slate-300 bg-white hover:border-blue-500'
                        }`}
                      >
                        {selectedIds.includes(item.history_id) && <Check className="w-3 h-3" />}
                      </button>
                      {getSourceIcon(item.source_type)}
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {item.source_label || 'Untitled Summary'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.history_id);
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg opacity-70 group-hover:opacity-100 transition-colors shrink-0"
                      title="Delete from history"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {idx === 0 && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                        Latest
                      </span>
                    )}
                    {isActive && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-600 text-white">
                        Viewing
                      </span>
                    )}
                    <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                      {item.language}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {item.length}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {item.reading_level} • {item.lens && (
  <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
    {LENS_LABEL_MAP[item.lens] || item.lens}
  </span>
)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center">
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      {formatDate(item.created_at)}
                    </span>
                    {msgCount > 0 && (
                      <span className="flex items-center text-slate-500 font-medium">
                        <MessageSquare className="w-3.5 h-3.5 mr-1 text-blue-500" />
                        {Math.floor(msgCount / 2)} Q&A
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
         {selectedIds.length >= 2 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-blue-50 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-blue-900">
              {selectedIds.length} selected (max 5)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompareSelected?.(selectedIds);
                  onClose?.();
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                Compare & Synthesize
              </button>
            </div>
          </div>
        )}
        <div className="px-6 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] text-slate-400">
          <span>Click any item to restore analysis</span>
          <span>Press Esc to close</span>
        </div>
      </aside>
    </div>
  );
}