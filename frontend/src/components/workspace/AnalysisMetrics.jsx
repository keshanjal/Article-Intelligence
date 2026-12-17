import { Minimize2, Clock, Gauge, ShieldCheck } from 'lucide-react';

export default function AnalysisMetrics({ metrics, semanticComplexity, citations = [] }) {
  if (!metrics) return null;

  const verifiedCount = citations.filter((c) => c.verified).length;
  const totalCitations = citations.length;

  const cards = [
    {
      label: 'Compression',
      value: metrics.compression_pct ? `${metrics.compression_pct}% shorter` : 'N/A',
      sub:
        metrics.source_words && metrics.summary_words
          ? `${metrics.source_words.toLocaleString()} → ${metrics.summary_words.toLocaleString()} words`
          : null,
      Icon: Minimize2,
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'Time Saved',
      value: metrics.time_saved_min ? `~${metrics.time_saved_min} min` : 'N/A',
      sub: metrics.read_time_min ? `${metrics.read_time_min}m source read` : null,
      Icon: Clock,
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'Complexity',
      value: semanticComplexity?.label
        ? `${semanticComplexity.label} (${semanticComplexity.score}/10)`
        : metrics.fk_grade
        ? `Grade ${metrics.fk_grade}`
        : 'N/A',
      sub: metrics.fk_grade ? `FK Grade ${metrics.fk_grade}` : null,
      Icon: Gauge,
      accent: 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'Source Grounding',
      value: totalCitations > 0 ? `${verifiedCount}/${totalCitations} verified` : 'Grounded',
      sub: totalCitations > 0 ? 'Click [P#] to verify' : 'Passage indexed',
      Icon: ShieldCheck,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map(({ label, value, sub, Icon, accent }) => (
        <div
          key={label}
          className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#182235] px-3.5 py-2.5 min-h-[72px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {label}
            </span>
            <Icon className={`w-3.5 h-3.5 shrink-0 ${accent}`} />
          </div>
          <div className="mt-1">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
              {value}
            </p>
            {sub && (
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {sub}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}