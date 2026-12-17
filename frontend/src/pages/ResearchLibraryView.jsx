import { useState, useMemo } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Star,
  Trash2,
  ExternalLink,
  FileText,
} from 'lucide-react';

export default function ResearchLibraryView({
  historyItems = [],
  sampleItems = [],
  onOpenHistoryItem,
  onDeleteHistoryItem,
  onOpenSample,
  onToast,
}) {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [favorites, setFavorites] = useState([]);

  const normalizedDocs = useMemo(() => {
    const real = historyItems.map((item) => ({
      id: `hist-${item.history_id}`,
      rawId: item.history_id,
      isSample: false,
      raw: item,
      title: item.source_label || 'Untitled Analysis',
      sourceType: item.source_type || 'text',
      lens: item.lens || 'quick_brief',
      language: item.language || 'English',
      date: item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Recent',
      wordCount: item.summary_data?.metrics?.source_words || 0,
    }));

    const samples = sampleItems.map((s) => ({
      id: `sample-${s.id}`,
      rawId: s.id,
      isSample: true,
      raw: s,
      title: s.title,
      sourceType: 'sample',
      lens: s.lens || 'quick_brief',
      language: 'English',
      date: 'Sample Preview',
      wordCount: s.summary?.metrics?.source_words || 450,
    }));

    return [...real, ...samples];
  }, [historyItems, sampleItems]);

  const filtered = useMemo(() => {
    return normalizedDocs.filter((doc) => {
      const matchesSource = sourceFilter === 'all' || doc.sourceType === sourceFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.lens.toLowerCase().includes(q) ||
        doc.language.toLowerCase().includes(q);
      return matchesSource && matchesSearch;
    });
  }, [normalizedDocs, sourceFilter, search]);

  const toggleFavorite = (id, e) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      onToast?.(exists ? 'Removed from favorites' : 'Added to favorites');
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">Research Library</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            All your analyzed content, organized in one place.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] self-start">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg text-xs font-medium ${
              viewMode === 'grid'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Grid view"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg text-xs font-medium ${
              viewMode === 'list'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="List view"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search + Source Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, lens, or language..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] text-sm text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] text-sm text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">All Sources</option>
          <option value="text">Text</option>
          <option value="url">URL</option>
          <option value="file">File / PDF</option>
          <option value="youtube">YouTube</option>
          <option value="podcast">Podcast</option>
          <option value="sample">Sample</option>
        </select>
      </div>

      {/* Documents */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-10 text-center">
          <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No matching analyses found</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try clearing your search filter or run a new analysis.
          </p>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
              : 'space-y-2.5'
          }
        >
          {filtered.map((doc) => {
            const isFav = favorites.includes(doc.id);
            return (
              <div
                key={doc.id}
                onClick={() =>
                  doc.isSample ? onOpenSample(doc.raw) : onOpenHistoryItem(doc.raw)
                }
                className={`group cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400 dark:hover:border-indigo-500 p-4 transition-all ${
                  viewMode === 'list' ? 'flex items-center justify-between gap-4' : 'flex flex-col justify-between'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] mb-1.5">
                    <span className="uppercase font-bold text-indigo-600 dark:text-indigo-400">
                      {doc.sourceType}
                    </span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {doc.lens.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                    {doc.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {doc.wordCount > 0 ? `${doc.wordCount.toLocaleString()} words • ` : ''}
                    {doc.date}
                  </p>
                </div>

                <div className={`flex items-center gap-1.5 ${viewMode === 'grid' ? 'mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 justify-end' : ''}`}>
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(doc.id, e)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      isFav
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                        : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={isFav ? 'Unfavorite' : 'Favorite'}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>

                  {!doc.isSample && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteHistoryItem?.(doc.rawId);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                      title="Delete saved item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 ml-1">
                    <span>Open</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}