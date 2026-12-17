import { useState } from 'react';
import {
  Plus,
  Search,
  GitCompare,
  Trash2,
  Loader2,
  PanelLeftClose,
  FileText,
  Link as LinkIcon,
  Upload,
  Video,
  Mic,
} from 'lucide-react';

const SOURCE_ICON_MAP = {
  text: FileText,
  url: LinkIcon,
  file: Upload,
  youtube: Video,
  podcast: Mic,
};

export default function HistoryRail({
  isOpen,
  onClose,
  items = [],
  isLoading,
  activeHistoryId,
  onSelect,
  onDelete,
  onNewAnalysis,
  onCompareSelected,
}) {
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  if (!isOpen) return null;

  const filtered = items.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      (item.source_label || '').toLowerCase().includes(q) ||
      (item.lens || '').toLowerCase().includes(q) ||
      (item.language || '').toLowerCase().includes(q)
    );
  });

  const toggleSelect = (id, e) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 5
        ? [...prev, id]
        : prev
    );
  };

  const handleCompare = () => {
    if (selectedIds.length < 2) return;
    onCompareSelected?.(selectedIds);
  };

  return (
    <aside className="hidden lg:flex w-[196px] shrink-0 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-[calc(100vh-190px)] min-h-[640px] rounded-l-2xl overflow-hidden">
      {/* Top Action */}
      <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onNewAnalysis}
          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Collapse history rail"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search */}
      <div className="p-2 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="relative">
          <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter..."
            className="w-full pl-6 pr-2 py-1 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 text-slate-800 dark:text-slate-100 outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {isLoading ? (
          <div className="flex justify-center py-8 text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center py-6 px-2">
            {items.length === 0 ? 'No saved analyses yet.' : 'No matches.'}
          </p>
        ) : (
          filtered.map((item) => {
            const Icon = SOURCE_ICON_MAP[item.source_type] || FileText;
            const isActive = item.history_id === activeHistoryId;
            const isChecked = selectedIds.includes(item.history_id);

            return (
              <div
                key={item.history_id}
                onClick={() => onSelect?.(item)}
                className={`group p-2 rounded-lg cursor-pointer transition-colors border ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-start gap-1.5">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onClick={(e) => toggleSelect(item.history_id, e)}
                    onChange={() => {}}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-0 cursor-pointer shrink-0"
                    title="Select to compare (2–5 items)"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <Icon className="w-3 h-3 text-slate-400 shrink-0" />
                      <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.source_label || 'Untitled'}
                      </p>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.language} • {(item.lens || 'quick_brief').replace('_', ' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete?.(item.history_id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 transition-opacity shrink-0"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Compare Action */}
      {selectedIds.length > 0 && (
        <div className="p-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 shrink-0 space-y-1.5">
          <button
            type="button"
            disabled={selectedIds.length < 2}
            onClick={handleCompare}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-[11px] font-semibold transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare ({selectedIds.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="w-full text-[10px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            Clear selection
          </button>
        </div>
      )}
    </aside>
  );
}