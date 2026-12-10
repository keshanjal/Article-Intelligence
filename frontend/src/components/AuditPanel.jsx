import { useState } from 'react';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  EyeOff,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const STATUS_STYLES = {
  supported: {
    label: 'Supported in text',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: CheckCircle2,
  },
  partially_supported: {
    label: 'Partially supported',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    Icon: AlertTriangle,
  },
  unverified: {
    label: 'Unverified assertion',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    Icon: HelpCircle,
  },
};

export default function AuditPanel({ audit, onSelectCitation }) {
  const [showRadarDetails, setShowRadarDetails] = useState(true);

  if (!audit) return null;

  const ratio = audit.fact_opinion_ratio || { fact_pct: 0, opinion_pct: 0, speculation_pct: 0 };
  const radar = audit.bias_radar;
  const claims = audit.claims || [];

  return (
    <section className="mt-8 pt-6 border-t border-slate-100 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center">
          <Scale className="w-4 h-4 mr-2 text-blue-600" />
          Trust, Bias & Evidence Audit
        </h3>
        {radar?.framing_direction && (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Framing: {radar.framing_direction}
          </span>
        )}
      </div>

      {/* Fact vs Opinion vs Speculation Progress Bar */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold mb-2">
          <span className="text-blue-700">Fact: {ratio.fact_pct}%</span>
          <span className="text-amber-700">Opinion: {ratio.opinion_pct}%</span>
          <span className="text-purple-700">Speculation: {ratio.speculation_pct}%</span>
        </div>
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-200">
          {ratio.fact_pct > 0 && (
            <div
              style={{ width: `${ratio.fact_pct}%` }}
              className="bg-blue-600 transition-all"
              title={`Verifiable Facts: ${ratio.fact_pct}%`}
            />
          )}
          {ratio.opinion_pct > 0 && (
            <div
              style={{ width: `${ratio.opinion_pct}%` }}
              className="bg-amber-500 transition-all"
              title={`Author Opinions: ${ratio.opinion_pct}%`}
            />
          )}
          {ratio.speculation_pct > 0 && (
            <div
              style={{ width: `${ratio.speculation_pct}%` }}
              className="bg-purple-500 transition-all"
              title={`Speculation / Predictions: ${ratio.speculation_pct}%`}
            />
          )}
        </div>
      </div>

      {/* Claims-to-Evidence Check */}
      {claims.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Claim-to-Evidence Check
          </h4>
          <div className="space-y-2.5">
            {claims.map((item, idx) => {
              const cfg = STATUS_STYLES[item.evidence_status] || STATUS_STYLES.unverified;
              const StatusIcon = cfg.Icon;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${cfg.classes}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        {cfg.label}
                      </span>
                      {item.paragraph_id && (
                        <button
                          type="button"
                          onClick={() => onSelectCitation(item.paragraph_id)}
                          className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white transition-colors"
                          title={`Inspect source paragraph P${item.paragraph_id}`}
                        >
                          P{item.paragraph_id}
                        </button>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-800">{item.claim}</p>
                    {item.evidence_note && (
                      <p className="text-xs text-slate-600">{item.evidence_note}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bias & Missing Perspectives Radar */}
      {radar && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRadarDetails((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-left bg-slate-50 hover:bg-slate-100 transition-colors"
          >
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
              <EyeOff className="w-4 h-4 mr-2 text-amber-600" />
              Framing Radar & Missing Perspectives
            </span>
            {showRadarDetails ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showRadarDetails && (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Loaded Language</p>
                  {radar.loaded_language?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {radar.loaded_language.map((phrase, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          “{phrase}”
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No strongly loaded phrasing detected.</p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Emotional Triggers</p>
                  {radar.emotional_triggers?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {radar.emotional_triggers.map((trigger, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-200"
                        >
                          {trigger}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Primarily matter-of-fact tone.</p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Missing Perspectives</p>
                {radar.missing_perspectives?.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                    {radar.missing_perspectives.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">Multiple viewpoints are already represented.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}