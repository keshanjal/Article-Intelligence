import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  FileText,
  Sparkles,
  ShieldCheck,
  Users,
  GitFork,
  Activity,
  BookOpen,
  Brain,
} from 'lucide-react';
import LensDashboard, { LENS_LABEL_MAP } from './LensDashboard';
import AuditPanel from './AuditPanel';
import EntitiesPanel from './EntitiesPanel';
import ArgumentMindMap from './ArgumentMindMap';

const TABS = [
  { id: 'summary', label: 'Summary', Icon: FileText },
  { id: 'lens', label: 'Lens Studio', Icon: Sparkles },
  { id: 'audit', label: 'Fact & Bias Audit', Icon: ShieldCheck },
  { id: 'entities', label: 'Entities', Icon: Users },
  { id: 'mindmap', label: 'Mind Map', Icon: GitFork },
];

export default function AnalysisTabs({
  summaryData,
  activeLens,
  summaryHeading,
  cleanSummaryBody,
  markdownComponents,
  linkifyCitations,
  paragraphs,
  onSelectCitation,
  onCopySuccess,
  defaultTab = 'summary',
}) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  const lensKey = summaryData?.lens || activeLens || 'quick_brief';
  const lensLabel = LENS_LABEL_MAP[lensKey] || 'Lens Studio';

  const citationCount = summaryData?.citations?.length || 0;
  const entityCount = summaryData?.entities?.length || 0;
  const claimCount = summaryData?.audit?.claims?.length || 0;

  const badgeFor = (id) => {
    if (id === 'summary' && citationCount > 0) return citationCount;
    if (id === 'audit' && claimCount > 0) return claimCount;
    if (id === 'entities' && entityCount > 0) return entityCount;
    return null;
  };

  return (
    <div className="flex flex-col min-h-0">
      {/* Sticky Underline Tab Bar */}
      <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 -mx-1 px-1 mb-6">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            const badge = badgeFor(id);
            const displayLabel = id === 'lens' ? lensLabel : label;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors border-b-2 -mb-px ${
                  isActive
                    ? 'border-blue-600 dark:border-blue-400 text-blue-700 dark:text-blue-300'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{displayLabel}</span>
                {badge !== null && (
                  <span
                    className={`ml-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="min-h-[320px]">
        {activeTab === 'summary' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center px-3.5 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg text-sm">
                <Activity className="w-4 h-4 text-blue-500 mr-2" />
                <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1.5">Sentiment:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{summaryData.sentiment || 'N/A'}</span>
              </div>
              <div className="flex items-center px-3.5 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg text-sm">
                <BookOpen className="w-4 h-4 text-purple-500 mr-2" />
                <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1.5">Tone:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{summaryData.tone || 'N/A'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <div className="xl:col-span-2 prose prose-slate dark:prose-invert max-w-none text-slate-700 dark:text-slate-200 leading-relaxed">
                {summaryHeading && (
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3 mt-0">
                    {summaryHeading}
                  </p>
                )}
                <ReactMarkdown components={markdownComponents}>
                  {linkifyCitations(cleanSummaryBody)}
                </ReactMarkdown>
              </div>

              {summaryData.key_terms?.length > 0 && (
                <div className="xl:col-span-1">
                  <div className="bg-blue-50/50 dark:bg-slate-950/60 border border-blue-100 dark:border-slate-800 rounded-xl p-4">
                    <h4 className="text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider mb-3 flex items-center">
                      <Brain className="w-3.5 h-3.5 mr-1.5" /> Key Vocabulary
                    </h4>
                    <ul className="space-y-3">
                      {summaryData.key_terms.map((item, idx) => (
                        <li key={idx} className="text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-100 block">{item.term}</span>
                          <span className="text-slate-600 dark:text-slate-300">{item.definition}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {citationCount > 0 && (
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center">
                    <ShieldCheck className="w-4 h-4 mr-1.5 text-emerald-600" />
                    Grounded Source Citations
                  </h4>
                  <button
                    type="button"
                    onClick={() => onSelectCitation?.(1)}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Browse All ({paragraphs?.length || 0})
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {summaryData.citations.map((cit, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onSelectCitation?.(cit.paragraph_id, cit.anchor_quote)}
                      className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 hover:bg-blue-50/40 dark:hover:bg-slate-800/70 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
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
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-100">{cit.claim}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'lens' && (
          <div className="[&>div]:!bg-slate-950/60 [&>div]:!border-slate-800">
            <LensDashboard
              lens={lensKey}
              lensData={summaryData.lens_data}
              onSelectCitation={(pid, quote) => onSelectCitation?.(pid, quote)}
              onCopySuccess={onCopySuccess}
            />
          </div>
        )}

        {activeTab === 'audit' && (
          <AuditPanel
            audit={summaryData.audit}
            onSelectCitation={(pid) => onSelectCitation?.(pid)}
          />
        )}

        {activeTab === 'entities' && (
          <EntitiesPanel
            entities={summaryData.entities}
            onSelectCitation={(pid) => onSelectCitation?.(pid)}
          />
        )}

        {activeTab === 'mindmap' && (
          <ArgumentMindMap
            argumentMap={summaryData.argument_map}
            onSelectCitation={(pid) => onSelectCitation?.(pid)}
            onCopySuccess={onCopySuccess}
          />
        )}
      </div>
    </div>
  );
}