import { useState } from 'react';
import { Play } from 'lucide-react';
import AnalysisWorkspaceHeader from './AnalysisWorkspaceHeader';
import AnalysisMetrics from './AnalysisMetrics';
import AnalysisSectionNavigation from './AnalysisSectionNavigation';
import AnalysisContent from './AnalysisContent';
import RightRail from '../RightRail';

export default function AnalysisWorkspace({
  title,
  sourceType,
  language,
  lens,
  summaryLength,
  readingLevel,
  summaryData,
  isCachedResult,
  summaryHeading,
  cleanSummaryBody,
  markdownComponents,
  linkifyCitations,
  paragraphs,
  sourceMeta,
  podcastAudioRef,
  rightPanelOpen,
  onToggleRightPanel,
  onCloseRightPanel,
  rightPanelTab,
  onRightPanelTabChange,
  activeParagraphId,
  activeQuote,
  onSelectCitation,
  onSelectParagraph,
  chatHistory,
  chatInput,
  onChatInputChange,
  onChatSubmit,
  isChatting,
  isGeneratingAudio,
  isSpeaking,
  onSpeak,
  onDownloadTxt,
  onDownloadPdf,
  onCopy,
  copied,
  onShare,
  onClear,
  onBackToLibrary,
  onCopySuccess,
}) {
  const [activeTab, setActiveTab] = useState('summary');

  return (
    <div className="flex flex-col min-h-[calc(100vh-56px)] bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <AnalysisWorkspaceHeader
        title={title}
        sourceType={sourceType}
        language={language}
        lens={lens}
        summaryLength={summaryLength}
        readingLevel={readingLevel}
        isSample={Boolean(summaryData?.isSample)}
        isCachedResult={isCachedResult}
        rightPanelOpen={rightPanelOpen}
        onToggleRightPanel={onToggleRightPanel}
        onBackToLibrary={onBackToLibrary}
        isGeneratingAudio={isGeneratingAudio}
        isSpeaking={isSpeaking}
        onSpeak={onSpeak}
        onDownloadTxt={onDownloadTxt}
        onDownloadPdf={onDownloadPdf}
        onCopy={onCopy}
        copied={copied}
        onShare={onShare}
        onClear={onClear}
      />

      <div className="flex flex-1 min-h-0">
        {/* Primary Analysis Canvas (expands automatically when right panel collapses) */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 space-y-5">
          {sourceMeta?.chapters?.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-slate-800 space-y-2">
              {sourceMeta.media_type === 'podcast' && sourceMeta.audio_url && (
                <audio ref={podcastAudioRef} controls src={sourceMeta.audio_url} className="w-full h-9" />
              )}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {sourceMeta.chapters.map((chap) => (
                  <button
                    key={chap.paragraph_id}
                    type="button"
                    onClick={() => {
                      if (sourceMeta.media_type === 'podcast' && podcastAudioRef?.current) {
                        podcastAudioRef.current.currentTime = chap.start_sec;
                        podcastAudioRef.current.play().catch(() => {});
                      }
                      onSelectCitation?.(chap.paragraph_id);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 shrink-0"
                  >
                    <Play className="w-3 h-3" /> {chap.label} P{chap.paragraph_id}
                  </button>
                ))}
              </div>
            </div>
          )}

          <AnalysisMetrics
            metrics={summaryData?.metrics}
            semanticComplexity={summaryData?.semantic_complexity}
            citations={summaryData?.citations || []}
          />

          <AnalysisSectionNavigation
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            summaryData={summaryData}
            activeLens={lens}
          />

          <div id="summary-content" className="pt-1 pb-12">
            <AnalysisContent
              activeTab={activeTab}
              summaryData={summaryData}
              activeLens={lens}
              summaryHeading={summaryHeading}
              cleanSummaryBody={cleanSummaryBody}
              markdownComponents={markdownComponents}
              linkifyCitations={linkifyCitations}
              paragraphs={paragraphs}
              onSelectCitation={onSelectCitation}
              onCopySuccess={onCopySuccess}
            />
          </div>
        </main>

        {/* Optional Collapsible Right Panel (Sources [P#] | AI Research Chat) */}
        {rightPanelOpen && (
  <div className="lg:pr-3 lg:pt-3 shrink-0">
    <RightRail
      isOpen={rightPanelOpen}
      onClose={onCloseRightPanel}
      activeTab={rightPanelTab}
      onTabChange={onRightPanelTabChange}
      paragraphs={paragraphs}
      activeParagraphId={activeParagraphId}
      activeQuote={activeQuote}
      citations={summaryData?.citations || []}
      onSelectParagraph={onSelectParagraph}
      chatHistory={chatHistory}
      chatInput={chatInput}
      onChatInputChange={onChatInputChange}
      onChatSubmit={onChatSubmit}
      isChatting={isChatting}
      isSample={Boolean(summaryData?.isSample)}
      markdownComponents={markdownComponents}
      linkifyCitations={linkifyCitations}
    />
  </div>
)}
      </div>
    </div>
  );
}