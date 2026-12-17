import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  BookOpen,
  MessageSquare,
  Send,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const SUGGESTED_PROMPTS = [
  'Summarize the core argument with [P#] citations.',
  'What limitations, caveats, or counterpoints are mentioned?',
  'List key numbers or facts and where they appear.',
];

export default function RightRail({
  isOpen,
  onClose,
  activeTab,
  onTabChange,
  paragraphs = [],
  activeParagraphId,
  activeQuote,
  citations = [],
  onSelectParagraph,
  chatHistory = [],
  chatInput,
  onChatInputChange,
  onChatSubmit,
  isChatting,
  isSample,
  markdownComponents,
  linkifyCitations,
}) {
  const activeParaRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (activeTab === 'sources' && activeParagraphId && activeParaRef.current) {
      activeParaRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeTab, activeParagraphId, isOpen]);

  useEffect(() => {
    if (activeTab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory.length, isChatting, activeTab]);

  const citedIds = [...new Set(citations.map((c) => Number(c.paragraph_id)).filter(Boolean))].sort(
    (a, b) => a - b
  );

  const currentIdx = paragraphs.findIndex((p) => Number(p.id) === Number(activeParagraphId));
  const canPrev = currentIdx > 0;
  const canNext = currentIdx >= 0 && currentIdx < paragraphs.length - 1;

  if (!isOpen) return null;

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-[330px] max-w-[92vw] lg:static lg:z-auto lg:w-[340px] shrink-0 flex flex-col bg-white dark:bg-[#0D1424] border-l border-slate-200 dark:border-slate-800 shadow-xl lg:shadow-none max-h-screen lg:max-h-[calc(100vh-132px)] lg:sticky lg:top-[120px] lg:rounded-r-2xl overflow-hidden">
      {/* Header with Switchable Tabs */}
      <div className="h-12 px-2.5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/60 dark:bg-[#111827]/70">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onTabChange('sources')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'sources'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Sources [P#]</span>
            {paragraphs.length > 0 && (
              <span className="text-[10px] opacity-80">({paragraphs.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('chat')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'chat'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat</span>
            {chatHistory.length > 0 && (
              <span className="text-[10px] px-1.5 rounded-full bg-white/20">
                {chatHistory.length}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          title="Collapse panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* SOURCES [P#] TAB */}
      {activeTab === 'sources' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {paragraphs.length > 0 && (
            <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-[#0D1424]">
              <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {citedIds.slice(0, 6).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onSelectParagraph(pid)}
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded transition-colors shrink-0 ${
                      Number(activeParagraphId) === pid
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-[#182235] text-indigo-700 dark:text-indigo-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    P{pid}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => canPrev && onSelectParagraph(paragraphs[currentIdx - 1].id)}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Previous paragraph"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => canNext && onSelectParagraph(paragraphs[currentIdx + 1].id)}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Next paragraph"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {paragraphs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                No indexed source paragraphs available.
              </p>
            ) : (
              paragraphs.map((p) => {
                const isSelected = Number(activeParagraphId) === Number(p.id);
                const matchingCits = citations.filter(
                  (c) => Number(c.paragraph_id) === Number(p.id)
                );
                return (
                  <div
                    key={p.id}
                    ref={isSelected ? activeParaRef : null}
                    onClick={() => onSelectParagraph(p.id)}
                    className={`p-3 rounded-xl border text-xs leading-relaxed cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-500 ring-1 ring-indigo-400/50 text-slate-900 dark:text-slate-100'
                        : 'bg-slate-50/60 dark:bg-[#182235]/80 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200/80 dark:bg-[#202D42] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        P{p.id}
                      </span>
                      {matchingCits.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="w-3 h-3" />
                          {matchingCits.length} cited
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap">{p.text}</p>
                    {isSelected && activeQuote && (
                      <p className="mt-2 pt-2 border-t border-indigo-200/70 dark:border-indigo-800/70 text-[11px] italic text-indigo-800 dark:text-indigo-200">
                        Matched quote: “{activeQuote}”
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CHAT TAB */}
      {activeTab === 'chat' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {chatHistory.length === 0 ? (
              <div className="py-5 px-2 space-y-4">
                <div className="text-center space-y-1">
                  <div className="w-9 h-9 mx-auto rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Grounded Document Q&amp;A
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Answers cite exact <code className="px-1 rounded bg-slate-100 dark:bg-[#182235]">[P#]</code> passages and never guess outside the text.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                    Try a starter question
                  </p>
                  {SUGGESTED_PROMPTS.map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      onClick={() => onChatInputChange(promptText)}
                      className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#182235]/80 hover:border-indigo-400 dark:hover:border-indigo-500 text-[11px] text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatHistory.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-none'
                        : 'bg-slate-100 dark:bg-[#182235] text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70 rounded-bl-none prose prose-xs dark:prose-invert max-w-none'
                    }`}
                  >
                    <ReactMarkdown components={markdownComponents}>
                      {linkifyCitations(String(msg.content || ''))}
                    </ReactMarkdown>
                  </div>
                </div>
              ))
            )}

            {isChatting && (
              <div className="flex justify-start">
                <div className="bg-slate-100 dark:bg-[#182235] text-slate-500 dark:text-slate-300 rounded-2xl rounded-bl-none px-3 py-2 text-xs flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Searching passages...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={onChatSubmit}
            className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0 bg-white dark:bg-[#0D1424]"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => onChatInputChange(e.target.value)}
              placeholder={
                isSample ? 'Sample preview — analyze text to chat...' : 'Ask about this source...'
              }
              disabled={isChatting}
              className="flex-1 text-xs px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#182235] text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || isChatting}
              className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 transition-colors shrink-0"
              title="Send question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}