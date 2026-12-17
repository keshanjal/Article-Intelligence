import { useEffect, useState } from 'react';
import { FolderPlus, FolderKanban, FileText, Trash2 } from 'lucide-react';

const STORAGE_KEY = 'ai_collections_v1';

const DEFAULT_COLLECTIONS = [
  {
    id: 'col-ai-research',
    name: 'AI & Agent Systems',
    description: 'Papers, benchmarks, and technical deep dives.',
    docIds: [],
    updatedAt: 'Sample collection',
  },
  {
    id: 'col-policy-risk',
    name: 'Policy, Governance & Risk',
    description: 'Regulations, audits, and compliance notes.',
    docIds: [],
    updatedAt: 'Sample collection',
  },
];

export default function CollectionsView({ historyItems = [], onOpenHistoryItem, onToast }) {
  const [collections, setCollections] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return DEFAULT_COLLECTIONS;
  });
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectedColId, setSelectedColId] = useState(null);
  const [assignHistoryId, setAssignHistoryId] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collections));
    } catch {
      // ignore storage errors
    }
  }, [collections]);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item = {
      id: `col-${Date.now()}`,
      name: newName.trim(),
      description: newDesc.trim() || 'Custom research collection.',
      docIds: [],
      updatedAt: 'Just now',
    };
    setCollections((prev) => [item, ...prev]);
    setNewName('');
    setNewDesc('');
    setSelectedColId(item.id);
    onToast?.(`Created collection "${item.name}"`);
  };

  const handleDeleteCol = (id) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
    if (selectedColId === id) setSelectedColId(null);
    onToast?.('Collection removed');
  };

  const handleAttachDoc = (colId) => {
    const hid = Number(assignHistoryId);
    if (!hid) return;
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id !== colId) return c;
        if (c.docIds.includes(hid)) return c;
        return { ...c, docIds: [...c.docIds, hid], updatedAt: 'Updated just now' };
      })
    );
    setAssignHistoryId('');
    onToast?.('Added saved analysis to collection');
  };

  const activeCol = collections.find((c) => c.id === selectedColId) || null;
  const historyMap = Object.fromEntries(historyItems.map((h) => [h.history_id, h]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">Collections</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Group saved research items into topical folders (stored locally in browser storage).
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New collection name..."
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <input
          type="text"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          placeholder="Short description (optional)..."
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
        >
          <FolderPlus className="w-4 h-4" />
          <span>Create Collection</span>
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {collections.map((col) => {
          const isSelected = col.id === selectedColId;
          return (
            <div
              key={col.id}
              onClick={() => setSelectedColId(isSelected ? null : col.id)}
              className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-indigo-500 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{col.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCol(col.id);
                  }}
                  className="p-1 text-slate-400 hover:text-rose-500 rounded-lg"
                  title="Delete collection"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{col.description}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{col.docIds.length} saved items</span>
                <span>{col.updatedAt}</span>
              </div>
            </div>
          );
        })}
      </div>

      {activeCol && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {activeCol.name} — Items
            </h2>
            {historyItems.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  value={assignHistoryId}
                  onChange={(e) => setAssignHistoryId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-800 dark:text-slate-100"
                >
                  <option value="">Select saved history item...</option>
                  {historyItems.map((h) => (
                    <option key={h.history_id} value={h.history_id}>
                      {h.source_label || `Item #${h.history_id}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!assignHistoryId}
                  onClick={() => handleAttachDoc(activeCol.id)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          {activeCol.docIds.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No items assigned yet. {historyItems.length > 0 ? 'Use the selector above to attach a saved history item.' : 'Sign in and analyze sources to save history items.'}
            </p>
          ) : (
            <div className="space-y-2">
              {activeCol.docIds.map((hid) => {
                const doc = historyMap[hid];
                if (!doc) return null;
                return (
                  <button
                    key={hid}
                    type="button"
                    onClick={() => onOpenHistoryItem?.(doc)}
                    className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 bg-slate-50/60 dark:bg-[#202D42]/60"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{doc.source_label || `Analysis #${hid}`}</span>
                    </span>
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 shrink-0">Open →</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}