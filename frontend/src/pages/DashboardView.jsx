import {
  Sparkles,
  ArrowRight,
  Library,
  Link as LinkIcon,
  Upload,
  Video,
  Mic,
  FileText,
  Clock,
} from 'lucide-react';

const QUICK_ACTIONS = [
  {
    mode: 'url',
    title: 'Article URL',
    desc: 'Extract and audit web articles with citations.',
    Icon: LinkIcon,
  },
  {
    mode: 'file',
    title: 'Upload PDF / File',
    desc: 'Analyze PDFs, docs, or audio with chunking.',
    Icon: Upload,
  },
  {
    mode: 'youtube',
    title: 'YouTube Video',
    desc: 'Summarize timestamped video transcripts.',
    Icon: Video,
  },
  {
    mode: 'podcast',
    title: 'Podcast & Audio',
    desc: 'Transcribe episodes and extract key takeaways.',
    Icon: Mic,
  },
];

export default function DashboardView({
  historyItems = [],
  sampleItems = [],
  onStartNewAnalysis,
  onQuickSourceSelect,
  onOpenLibrary,
  onSelectHistoryItem,
  onSelectSample,
}) {
  const recentHistory = historyItems.slice(0, 4);
  const hasRealHistory = recentHistory.length > 0;

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multilingual Research Studio</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Understand more. Research smarter.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Transform articles, documents, videos and podcasts into grounded insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartNewAnalysis}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
          >
            <span>Start New Analysis</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
          >
            <Library className="w-4 h-4 text-indigo-500" />
            <span>Explore Library</span>
          </button>
        </div>
      </section>

      {/* Sample Overview Metrics */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Workspace Overview (Sample Prototype Metrics)
          </h2>
        </div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Analyses</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              {hasRealHistory ? historyItems.length : 128}
            </p>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">Sample baseline</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Documents Processed</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">46</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Sample figures</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Saved Insights</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">84</p>
            <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1">Sample metrics</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Research Activity</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">18.5 hrs</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Estimated reading saved</p>
          </div>
        </div>
      </section>

      {/* Quick Action Cards */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Quick Source Launchers</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {QUICK_ACTIONS.map(({ mode, title, desc, Icon }) => (
            <button
              key={mode}
              type="button"
              onClick={() => onQuickSourceSelect(mode)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400 dark:hover:border-indigo-500 p-4 transition-all"
            >
              <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Research */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {hasRealHistory ? 'Recent Research' : 'Sample Research Previews'}
          </h2>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            View All →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hasRealHistory
            ? recentHistory.map((item) => (
                <button
                  key={item.history_id}
                  type="button"
                  onClick={() => onSelectHistoryItem(item)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400 dark:hover:border-indigo-500 p-4 transition-all"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                    <span className="uppercase font-semibold text-indigo-600 dark:text-indigo-400">
                      {item.source_type}
                    </span>
                    <span>{item.language} • {(item.lens || 'quick_brief').replace('_', ' ')}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {item.source_label || 'Saved Analysis'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Saved'}</span>
                  </p>
                </button>
              ))
            : sampleItems.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400 dark:hover:border-indigo-500 p-4 transition-all"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">{sample.badge}</span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Sample
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{sample.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{sample.subtitle}</p>
                </button>
              ))}
        </div>
      </section>
    </div>
  );
}