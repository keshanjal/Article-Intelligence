import {
  FileText,
  Sparkles,
  ShieldCheck,
  Scale,
  BookOpen,
  Users,
  GitFork,
  ClipboardCheck,
} from 'lucide-react';
import { LENS_LABEL_MAP } from '../LensDashboard';

export default function AnalysisSectionNavigation({
  activeTab,
  onChangeTab,
  summaryData,
  activeLens,
}) {
  const lensKey = summaryData?.lens || activeLens || 'quick_brief';
  const lensLabel = LENS_LABEL_MAP[lensKey] || 'Lens Studio';

  const citationCount = summaryData?.citations?.length || 0;
  const claimCount = summaryData?.audit?.claims?.length || 0;
  const entityCount = summaryData?.entities?.length || 0;
  const vocabCount = summaryData?.key_terms?.length || 0;

  const tabs = [
    { id: 'summary', label: 'Summary', Icon: FileText, show: true },
    { id: 'lens', label: lensLabel, Icon: Sparkles, show: Boolean(summaryData?.lens_data) },
    {
      id: 'citations',
      label: 'Citations',
      Icon: ShieldCheck,
      badge: citationCount > 0 ? citationCount : null,
      show: citationCount > 0,
    },
    {
      id: 'audit',
      label: 'Sentiment & Bias',
      Icon: Scale,
      badge: claimCount > 0 ? claimCount : null,
      show: Boolean(summaryData?.audit),
    },
    {
      id: 'vocabulary',
      label: 'Vocabulary',
      Icon: BookOpen,
      badge: vocabCount > 0 ? vocabCount : null,
      show: vocabCount > 0,
    },
    {
      id: 'entities',
      label: 'Entities',
      Icon: Users,
      badge: entityCount > 0 ? entityCount : null,
      show: entityCount > 0,
    },
    {
      id: 'mindmap',
      label: 'Mind Map',
      Icon: GitFork,
      show: Boolean(summaryData?.argument_map),
    },
    {
      id: 'method',
      label: 'Audit Summary',
      Icon: ClipboardCheck,
      show: Boolean(summaryData?.audit),
    },
  ].filter((t) => t.show);

  return (
    <nav
      aria-label="Analysis sections"
      className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm"
    >
      <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map(({ id, label, Icon, badge }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors ${
                isActive
                  ? 'border-indigo-600 dark:border-indigo-400 text-indigo-700 dark:text-indigo-300'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              {badge !== null && badge !== undefined && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300'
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
    </nav>
  );
}