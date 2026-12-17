import ReactMarkdown from 'react-markdown';
import { Activity, BookOpen, ShieldCheck, Brain } from 'lucide-react';
import LensDashboard from '../LensDashboard';
import AuditPanel from '../AuditPanel';
import EntitiesPanel from '../EntitiesPanel';
import ArgumentMindMap from '../ArgumentMindMap';

export default function AnalysisContent({
  activeTab,
  summaryData,
  activeLens,
  summaryHeading,
  cleanSummaryBody,
  markdownComponents,
  linkifyCitations,
  paragraphs = [],
  onSelectCitation,
  onCopySuccess,
}) {
  const lensKey = summaryData?.lens || activeLens || 'quick_brief';

  if (activeTab === 'summary') {
    return (
      <article className="max-w-[820px] mx-auto space-y-6 py-2">
        <div className="flex flex-wrap gap-2.5">
          <div className="inline-flex items-center px-3 py-1.5 bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
            <Activity className="w-3.5 h-3.5 text-indigo-500 mr-1.5" />
            <span className="font-medium text-slate-500 dark:text-slate-400 mr-1">Sentiment:</span>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {summaryData.sentiment || 'N/A'}
            </span>
          </div>
          <div className="inline-flex items-center px-3 py-1.5 bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
            <BookOpen className="w-3.5 h-3.5 text-violet-500 mr-1.5" />
            <span className="font-medium text-slate-500 dark:text-slate-400 mr-1">Tone:</span>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {summaryData.tone || 'N/A'}
            </span>
          </div>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none text-[15px] sm:text-base leading-[1.8] text-slate-800 dark:text-slate-200">
          {summaryHeading && (
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 mt-0">
              {summaryHeading}
            </p>
          )}
          <ReactMarkdown components={markdownComponents}>
            {linkifyCitations(cleanSummaryBody)}
          </ReactMarkdown>
        </div>

        {summaryData.citations?.length > 0 && (
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Key Grounded Citations
              </h3>
              <button
                type="button"
                onClick={() => onSelectCitation?.(1)}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Inspect All Passages ({paragraphs.length})
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {summaryData.citations.slice(0, 4).map((cit, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectCitation?.(cit.paragraph_id, cit.anchor_quote)}
                  className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      P{cit.paragraph_id}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        cit.verified
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {cit.verified ? 'Verified Quote' : 'Paraphrased'}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100 line-clamp-2">
                    {cit.claim}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    );
  }

  if (activeTab === 'lens') {
    return (
      <div className="w-full">
        <LensDashboard
          lens={lensKey}
          lensData={summaryData.lens_data}
          onSelectCitation={(pid, quote) => onSelectCitation?.(pid, quote)}
          onCopySuccess={onCopySuccess}
        />
      </div>
    );
  }

  if (activeTab === 'citations') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Source Citations &amp; Verification
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {summaryData.citations?.length || 0} references
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {(summaryData.citations || []).map((cit, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectCitation?.(cit.paragraph_id, cit.anchor_quote)}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] hover:border-indigo-400 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                  P{cit.paragraph_id}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    cit.verified
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {cit.verified ? 'Verified Quote' : 'Paraphrased'}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{cit.claim}</p>
              {cit.anchor_quote && (
                <p className="text-xs italic text-slate-500 dark:text-slate-400 border-l-2 border-indigo-400/60 pl-2.5">
                  “{cit.anchor_quote}”
                </p>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'vocabulary') {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Brain className="w-4 h-4 text-indigo-500" />
          Key Vocabulary
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {(summaryData.key_terms || []).map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235]"
            >
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                {item.term}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.definition}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'audit' || activeTab === 'method') {
    return (
      <AuditPanel
        audit={summaryData.audit}
        onSelectCitation={(pid) => onSelectCitation?.(pid)}
      />
    );
  }

  if (activeTab === 'entities') {
    return (
      <EntitiesPanel
        entities={summaryData.entities}
        onSelectCitation={(pid) => onSelectCitation?.(pid)}
      />
    );
  }

  if (activeTab === 'mindmap') {
    return (
      <div className="w-full min-h-[460px]">
        <ArgumentMindMap
          argumentMap={summaryData.argument_map}
          onSelectCitation={(pid) => onSelectCitation?.(pid)}
          onCopySuccess={onCopySuccess}
        />
      </div>
    );
  }

  return null;
}