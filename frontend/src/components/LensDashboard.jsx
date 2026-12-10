import { useState } from 'react';
import {
  Zap,
  GraduationCap,
  Briefcase,
  Microscope,
  Megaphone,
  FileWarning,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  ShieldCheck,
  Calendar,
  DollarSign,
} from 'lucide-react';
import StudyQuizCard from './StudyQuizCard';

export const LENS_OPTIONS = [
  { id: 'quick_brief', label: 'Quick Brief', subtitle: 'TL;DR & Fact Check', Icon: Zap },
  { id: 'study_companion', label: 'Study Companion', subtitle: 'Quiz & Flashcards', Icon: GraduationCap },
  { id: 'executive_brief', label: 'Executive Brief', subtitle: 'Metrics, Pros/Cons & Actions', Icon: Briefcase },
  { id: 'deep_literature_audit', label: 'Research Audit', subtitle: 'Methods, Findings & Limits', Icon: Microscope },
  { id: 'repurpose_studio', label: 'Repurpose Studio', subtitle: 'Hooks, Threads & Blurbs', Icon: Megaphone },
  { id: 'clause_risk_scanner', label: 'Clause & Risk', subtitle: 'Obligations, Deadlines & Risks', Icon: FileWarning },
];

export const LENS_LABEL_MAP = Object.fromEntries(
  LENS_OPTIONS.map((opt) => [opt.id, opt.label])
);

function QuickBriefCard({ data }) {
  return (
    <section className="mb-8 p-5 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-blue-900 uppercase tracking-wider flex items-center">
          <Zap className="w-4 h-4 mr-2 text-blue-600" />
          Quick Brief & Fact Check
        </h3>
        {data.fact_check_verdict && (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white text-blue-800 border border-blue-200">
            {data.fact_check_verdict}
          </span>
        )}
      </div>

      {data.tldr_bullets?.length > 0 && (
        <ul className="space-y-2">
          {data.tldr_bullets.map((bullet, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-800">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      )}

      {data.bottom_line && (
        <div className="p-3.5 rounded-xl bg-white border border-blue-100 text-sm text-slate-700">
          <span className="font-bold text-blue-900">Bottom Line: </span>
          {data.bottom_line}
        </div>
      )}
    </section>
  );
}

function ExecutiveMatrix({ data, onSelectCitation }) {
  const priorityStyle = {
    High: 'bg-rose-50 text-rose-700 border-rose-200',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200',
    Low: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <section className="mb-8 p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-5">
      <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center">
        <Briefcase className="w-4 h-4 mr-2 text-blue-600" />
        Executive Brief & Decision Matrix
      </h3>

      {data.bottom_line_impact && (
        <div className="p-4 rounded-xl bg-slate-800 text-white text-sm leading-relaxed">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-300 block mb-1">
            Bottom-Line Impact
          </span>
          {data.bottom_line_impact}
        </div>
      )}

      {data.key_metrics?.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {data.key_metrics.map((m, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200">
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-xs font-semibold text-slate-500 truncate">{m.label}</span>
                {m.paragraph_id && (
                  <button
                    type="button"
                    onClick={() => onSelectCitation(m.paragraph_id)}
                    className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white"
                  >
                    P{m.paragraph_id}
                  </button>
                )}
              </div>
              <p className="text-base font-bold text-slate-800">{m.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200">
          <h4 className="text-xs font-bold text-emerald-800 uppercase mb-2 flex items-center">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Pros & Upsides
          </h4>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 list-disc pl-4">
            {(data.pros || []).map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </div>
        <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200">
          <h4 className="text-xs font-bold text-rose-800 uppercase mb-2 flex items-center">
            <XCircle className="w-3.5 h-3.5 mr-1.5" /> Cons & Trade-Offs
          </h4>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 list-disc pl-4">
            {(data.cons || []).map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      </div>

      {data.risks?.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
          <h4 className="text-xs font-bold text-amber-800 uppercase mb-2 flex items-center">
            <AlertTriangle className="w-3.5 h-3.5 mr-1.5" /> Key Risks
          </h4>
          <ul className="space-y-1 text-xs sm:text-sm text-slate-700 list-disc pl-4">
            {data.risks.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}

      {data.action_items?.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider">Action Items</h4>
          {data.action_items.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm"
            >
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${priorityStyle[item.priority] || priorityStyle.Medium}`}>
                  {item.priority}
                </span>
                <span className="font-medium text-slate-800">{item.action}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{item.deadline_or_horizon}</span>
                {item.paragraph_id && (
                  <button
                    type="button"
                    onClick={() => onSelectCitation(item.paragraph_id)}
                    className="font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white"
                  >
                    P{item.paragraph_id}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ResearchAuditCard({ data, onSelectCitation }) {
  return (
    <section className="mb-8 p-5 rounded-2xl bg-teal-50/40 border border-teal-200 space-y-5">
      <h3 className="text-sm font-bold text-teal-900 uppercase tracking-wider flex items-center">
        <Microscope className="w-4 h-4 mr-2 text-teal-600" />
        Deep Literature Audit
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-teal-100">
          <p className="text-xs font-bold text-teal-700 uppercase mb-1">Research Question</p>
          <p className="text-xs sm:text-sm text-slate-700">{data.research_question}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-teal-100">
          <p className="text-xs font-bold text-teal-700 uppercase mb-1">Methodology</p>
          <p className="text-xs sm:text-sm text-slate-700">{data.methodology}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-teal-100">
          <p className="text-xs font-bold text-teal-700 uppercase mb-1">Sample & Data Basis</p>
          <p className="text-xs sm:text-sm text-slate-700">{data.sample_and_data_basis}</p>
        </div>
      </div>

      {data.core_findings?.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-600 uppercase">Core Findings</h4>
          {data.core_findings.map((f, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 flex items-start justify-between gap-3">
              <p className="text-sm text-slate-800">{f.finding}</p>
              {f.paragraph_id && (
                <button
                  type="button"
                  onClick={() => onSelectCitation(f.paragraph_id)}
                  className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white shrink-0"
                >
                  P{f.paragraph_id}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {data.limitations?.length > 0 && (
        <div className="p-4 rounded-xl bg-white border border-amber-200">
          <h4 className="text-xs font-bold text-amber-800 uppercase mb-2">Limitations & Open Gaps</h4>
          <ul className="space-y-1 text-xs sm:text-sm text-slate-700 list-disc pl-4">
            {data.limitations.map((lim, i) => <li key={i}>{lim}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}

function CreatorRepurposeCard({ data, onSelectCitation, onCopySuccess }) {
  const [copiedKey, setCopiedKey] = useState('');

  const copyText = async (key, text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onCopySuccess?.(`${label} copied!`);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const fullThread = (data.social_thread_outline || [])
    .map((post, i) => `${i + 1}/ ${post}`)
    .join('\n\n');

  return (
    <section className="mb-8 p-5 rounded-2xl bg-purple-50/40 border border-purple-200 space-y-5">
      <h3 className="text-sm font-bold text-purple-900 uppercase tracking-wider flex items-center">
        <Megaphone className="w-4 h-4 mr-2 text-purple-600" />
        Repurpose Studio
      </h3>

      {data.core_hooks?.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase mb-2">Scroll-Stopping Hooks</h4>
          <div className="space-y-2">
            {data.core_hooks.map((hook, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white border border-purple-100 flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-slate-800">{hook}</span>
                <button
                  type="button"
                  onClick={() => copyText(`hook-${idx}`, hook, 'Hook')}
                  className="p-1.5 text-slate-400 hover:text-purple-700 rounded-lg shrink-0"
                  title="Copy hook"
                >
                  {copiedKey === `hook-${idx}` ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.quotable_stats?.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase mb-2">Quotable Stats & Soundbites</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.quotable_stats.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-medium text-slate-800">“{item.stat_or_quote}”</p>
                {item.paragraph_id && (
                  <button
                    type="button"
                    onClick={() => onSelectCitation(item.paragraph_id)}
                    className="text-xs font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white shrink-0"
                  >
                    P{item.paragraph_id}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {data.social_thread_outline?.length > 0 && (
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center justify-between mb-2.5">
            <h4 className="text-xs font-bold text-slate-600 uppercase">LinkedIn / X Thread Outline</h4>
            <button
              type="button"
              onClick={() => copyText('thread', fullThread, 'Thread outline')}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100"
            >
              {copiedKey === 'thread' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy Thread
            </button>
          </div>
          <ol className="space-y-2 text-xs sm:text-sm text-slate-700 list-decimal pl-5">
            {data.social_thread_outline.map((post, i) => <li key={i}>{post}</li>)}
          </ol>
        </div>
      )}

      {data.newsletter_blurb && (
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-slate-600 uppercase">Newsletter Blurb</h4>
            <button
              type="button"
              onClick={() => copyText('blurb', data.newsletter_blurb, 'Newsletter blurb')}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100"
            >
              {copiedKey === 'blurb' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy Blurb
            </button>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{data.newsletter_blurb}</p>
        </div>
      )}
    </section>
  );
}

function ClauseRiskTable({ data, onSelectCitation }) {
  const severityStyle = {
    High: 'bg-rose-100 text-rose-800 border-rose-300',
    Medium: 'bg-amber-100 text-amber-800 border-amber-300',
    Low: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  };

  return (
    <section className="mb-8 p-5 rounded-2xl bg-rose-50/40 border border-rose-200 space-y-5">
      <h3 className="text-sm font-bold text-rose-900 uppercase tracking-wider flex items-center">
        <FileWarning className="w-4 h-4 mr-2 text-rose-600" />
        Clause & Risk Scanner
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <h4 className="text-xs font-bold text-slate-600 uppercase mb-2 flex items-center">
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-blue-600" /> Obligations
          </h4>
          {data.obligations?.length > 0 ? (
            <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
              {data.obligations.map((o, i) => <li key={i}>{o}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">None explicitly stated.</p>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <h4 className="text-xs font-bold text-slate-600 uppercase mb-2 flex items-center">
            <Calendar className="w-3.5 h-3.5 mr-1.5 text-amber-600" /> Deadlines
          </h4>
          {data.deadlines?.length > 0 ? (
            <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
              {data.deadlines.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No explicit deadlines found.</p>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <h4 className="text-xs font-bold text-slate-600 uppercase mb-2 flex items-center">
            <DollarSign className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> Financial Terms
          </h4>
          {data.financial_terms?.length > 0 ? (
            <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
              {data.financial_terms.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No financial terms specified.</p>
          )}
        </div>
      </div>

      {data.risky_clauses?.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-600 uppercase">Flagged Clauses & Exact Quotes</h4>
          {data.risky_clauses.map((clause, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${severityStyle[clause.severity] || severityStyle.Medium}`}>
                    {clause.severity} Risk
                  </span>
                  <span className="text-sm font-bold text-slate-800">{clause.clause_title}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {clause.quote_verified && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      Exact Quote Verified
                    </span>
                  )}
                  {clause.paragraph_id && (
                    <button
                      type="button"
                      onClick={() => onSelectCitation(clause.paragraph_id, clause.exact_quote)}
                      className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white"
                    >
                      P{clause.paragraph_id}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-700">{clause.summary}</p>
              {clause.exact_quote && (
                <p className="text-xs text-slate-500 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  “{clause.exact_quote}”
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function LensDashboard({ lens, lensData, onSelectCitation, onCopySuccess }) {
  if (!lensData) return null;

  switch (lens) {
    case 'quick_brief':
      return <QuickBriefCard data={lensData} />;
    case 'study_companion':
      return <StudyQuizCard data={lensData} onSelectCitation={onSelectCitation} />;
    case 'executive_brief':
      return <ExecutiveMatrix data={lensData} onSelectCitation={onSelectCitation} />;
    case 'deep_literature_audit':
      return <ResearchAuditCard data={lensData} onSelectCitation={onSelectCitation} />;
    case 'repurpose_studio':
      return (
        <CreatorRepurposeCard
          data={lensData}
          onSelectCitation={onSelectCitation}
          onCopySuccess={onCopySuccess}
        />
      );
    case 'clause_risk_scanner':
      return <ClauseRiskTable data={lensData} onSelectCitation={onSelectCitation} />;
    default:
      return null;
  }
}