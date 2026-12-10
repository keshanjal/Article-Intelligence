import { forwardRef } from 'react';
import { Sparkles, ShieldCheck, BookOpen, Activity } from 'lucide-react';

const SummaryCardTemplate = forwardRef(function SummaryCardTemplate(
  { title, summaryData, language, length, readingLevel, lensLabel },
  ref
) {
  if (!summaryData) return null;

  const bullets = (summaryData.summary || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*#>\s]+/, '').replace(/\[P?\d+\]/g, '').trim())
    .filter(Boolean)
    .slice(0, 4);

  const metrics = summaryData.metrics || {};
  const verifiedCount = (summaryData.citations || []).filter((c) => c.verified).length;

  return (
    <div
      ref={ref}
      className="w-[860px] p-9 rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-slate-100 font-sans border border-slate-700/80 space-y-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-700/70 pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
            <Sparkles className="w-3.5 h-3.5" />
            {lensLabel || 'Quick Brief'} • {language}
          </div>
          <h2 className="text-2xl font-bold text-white leading-snug line-clamp-2">
            {title || `${language} Intelligence Summary`}
          </h2>
          <p className="text-xs text-slate-400">
            {length} • {readingLevel}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-[11px] uppercase text-slate-400 flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-sky-400" /> Sentiment
          </p>
          <p className="text-base font-bold text-white mt-1">{summaryData.sentiment || 'N/A'}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-[11px] uppercase text-slate-400 flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-purple-400" /> Tone
          </p>
          <p className="text-base font-bold text-white mt-1">{summaryData.tone || 'N/A'}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-[11px] uppercase text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Grounding
          </p>
          <p className="text-base font-bold text-white mt-1">
            {metrics.compression_ratio_pct != null ? `${metrics.compression_ratio_pct}% shorter` : `${verifiedCount} verified`}
          </p>
        </div>
      </div>

      <div className="space-y-3 bg-white/5 border border-white/10 rounded-2xl p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-300">Key Takeaways</p>
        <ul className="space-y-2.5 text-sm text-slate-200 leading-relaxed">
          {bullets.map((b, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-1.5 w-2 h-2 rounded-full bg-blue-400 shrink-0" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
        <span>Article Intelligence</span>
        <span>Grounded Multi-Lens Synthesis</span>
      </div>
    </div>
  );
});

export default SummaryCardTemplate;