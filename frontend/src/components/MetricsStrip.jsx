import { Clock, FileText, Gauge, Scissors, ShieldCheck } from 'lucide-react';

export default function MetricsStrip({ metrics, semanticComplexity, citations }) {
  if (!metrics && !semanticComplexity) return null;

  const totalCitations = citations?.length || 0;
  const verifiedCitations = citations?.filter((c) => c.verified).length || 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      {metrics && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center text-xs font-semibold text-slate-500 mb-1">
            <Scissors className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
            Compression
          </div>
          <p className="text-lg font-bold text-slate-800">{metrics.compression_ratio_pct}% shorter</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {metrics.original_word_count?.toLocaleString()} → {metrics.summary_word_count?.toLocaleString()} words
          </p>
          {metrics.chunked && (
            <span className="inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              Map-Reduce • {metrics.chunk_count} sections
            </span>
          )}
        </div>
      )}

      {metrics && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center text-xs font-semibold text-slate-500 mb-1">
            <Clock className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
            Time Saved
          </div>
          <p className="text-lg font-bold text-slate-800">
            ~{metrics.time_saved_min} min
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {metrics.original_read_time_min}m read → {metrics.summary_read_time_min}m summary
          </p>
        </div>
      )}

      {(semanticComplexity || metrics?.flesch_kincaid_grade != null) && (
        <div
          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200"
          title={semanticComplexity?.rationale || ''}
        >
          <div className="flex items-center text-xs font-semibold text-slate-500 mb-1">
            <Gauge className="w-3.5 h-3.5 mr-1.5 text-purple-600" />
            Complexity
          </div>
          <p className="text-lg font-bold text-slate-800">
            {semanticComplexity ? `${semanticComplexity.level} (${semanticComplexity.score}/10)` : `Grade ${metrics.flesch_kincaid_grade}`}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {metrics?.flesch_kincaid_grade != null
              ? `FK Grade ${metrics.flesch_kincaid_grade} • Fog ${metrics.gunning_fog ?? '—'}`
              : semanticComplexity?.rationale || 'Semantic rating'}
          </p>
        </div>
      )}

      {totalCitations > 0 && (
        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
          <div className="flex items-center text-xs font-semibold text-emerald-700 mb-1">
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
            Source Grounding
          </div>
          <p className="text-lg font-bold text-emerald-900">
            {verifiedCitations}/{totalCitations} verified
          </p>
          <p className="text-xs text-emerald-700 mt-0.5 flex items-center">
            <FileText className="w-3 h-3 mr-1" /> Click any [P#] to inspect
          </p>
        </div>
      )}
    </div>
  );
}