import { useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  Square,
  FileText,
  FileDown,
  Copy,
  Check,
  Share2,
  Trash2,
  PanelRight,
  Loader2,
  MoreHorizontal,
  Zap,
} from 'lucide-react';
import { LENS_LABEL_MAP } from '../LensDashboard';

export default function AnalysisWorkspaceHeader({
  title,
  sourceType,
  language,
  lens,
  summaryLength,
  readingLevel,
  isSample,
  isCachedResult,
  rightPanelOpen,
  onToggleRightPanel,
  onBackToLibrary,
  isGeneratingAudio,
  isSpeaking,
  onSpeak,
  onDownloadTxt,
  onDownloadPdf,
  onCopy,
  copied,
  onShare,
  onClear,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
      <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Left: Breadcrumb + Title + Metadata */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            <button
              type="button"
              onClick={onBackToLibrary}
              className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Research Library</span>
            </button>
            <span>/</span>
            <span className="text-slate-700 dark:text-slate-200">Analysis Workspace</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate max-w-[460px]">
              {title || `${language} Analysis`}
            </h1>
            {isSample ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70">
                Sample
              </span>
            ) : (
              isCachedResult && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70">
                  <Zap className="w-2.5 h-2.5" /> Cached
                </span>
              )
            )}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="capitalize">{sourceType || 'text'}</span>
            {' • '}
            {language}
            {' • '}
            {LENS_LABEL_MAP[lens] || 'Quick Brief'}
            {' • '}
            {summaryLength}
            {' • '}
            {readingLevel}
          </p>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center flex-wrap gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onSpeak}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              isSpeaking
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182235] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {isGeneratingAudio ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isSpeaking ? (
              <Square className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {isGeneratingAudio ? 'Loading...' : isSpeaking ? 'Stop' : 'Listen'}
            </span>
          </button>

          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182235] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={onToggleRightPanel}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              rightPanelOpen
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182235] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title="Toggle Sources & AI Research Chat"
          >
            <PanelRight className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{rightPanelOpen ? 'Hide Panel' : 'Sources & Chat'}</span>
          </button>

          {/* Overflow Menu for Exports & Clear */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182235] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="More actions"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-44 z-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182235] shadow-lg py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDownloadTxt();
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span>Export TXT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDownloadPdf();
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FileDown className="w-3.5 h-3.5 text-slate-400" />
                    <span>Export PDF</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onClear();
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Close Analysis</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}