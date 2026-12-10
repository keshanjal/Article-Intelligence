import { useEffect, useRef } from 'react';
import {
  X,
  BookOpen,
  ShieldCheck,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

function renderHighlightedParagraph(text, quote) {
  if (!quote || quote.length < 8) return text;
  const idx = text.toLowerCase().indexOf(quote.toLowerCase());
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + quote.length);
  const after = text.slice(idx + quote.length);

  return (
    <>
      {before}
      <mark className="bg-amber-200 text-slate-900 px-1 rounded-xs font-medium">{match}</mark>
      {after}
    </>
  );
}

function formatMMSS(sec) {
  const total = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function SourceDrawer({
  isOpen,
  onClose,
  paragraphs,
  activeParagraphId,
  activeQuote,
  citations = [],
  onSelectParagraph,
  sourceMeta = null,
}) {
  const paraRefs = useRef({});
  const wasOpenRef = useRef(false);

  const currentIndex = paragraphs.findIndex((p) => p.id === activeParagraphId);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex !== -1 && currentIndex < paragraphs.length - 1;

  // Scroll active paragraph into view
  useEffect(() => {
    if (isOpen && activeParagraphId && paraRefs.current[activeParagraphId]) {
      const justOpened = !wasOpenRef.current;
      setTimeout(() => {
        paraRefs.current[activeParagraphId]?.scrollIntoView({
          behavior: 'smooth',
          block: justOpened ? 'center' : 'nearest',
        });
      }, justOpened ? 120 : 20);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, activeParagraphId]);

  // Keyboard navigation: Escape to close, Left/Right arrows to step through paragraphs
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;

      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowLeft') {
        if (hasPrev) {
          e.preventDefault();
          onSelectParagraph?.(paragraphs[currentIndex - 1].id);
        }
      } else if (e.key === 'ArrowRight') {
        if (hasNext) {
          e.preventDefault();
          onSelectParagraph?.(paragraphs[currentIndex + 1].id);
        } else if (currentIndex === -1 && paragraphs.length > 0) {
          e.preventDefault();
          onSelectParagraph?.(paragraphs[0].id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onSelectParagraph, paragraphs, currentIndex, hasPrev, hasNext]);

  if (!isOpen) return null;

  const citedIds = [...new Set(citations.map((c) => c.paragraph_id))].sort((a, b) => a - b);

  const matchingCitation = citations.find((c) => c.paragraph_id === activeParagraphId);
  const highlightQuote =
    activeQuote || (matchingCitation?.verified ? matchingCitation.anchor_quote : '');

  const handleParagraphClick = (pid) => {
    if (window.getSelection()?.toString()) return; // Preserve drag-to-copy text selection
    if (pid !== activeParagraphId) {
      onSelectParagraph?.(pid);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-800">Source Passages</h2>
            {activeParagraphId && (
              <span className="text-xs font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
                P{activeParagraphId} / {paragraphs.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => hasPrev && onSelectParagraph?.(paragraphs[currentIndex - 1].id)}
              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none"
              title="Previous paragraph (Left Arrow)"
              aria-label="Previous paragraph"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => hasNext && onSelectParagraph?.(paragraphs[currentIndex + 1].id)}
              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none"
              title="Next paragraph (Right Arrow)"
              aria-label="Next paragraph"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 ml-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              title="Close (Esc)"
              aria-label="Close source drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick-jump bar for cited paragraphs */}
        {citedIds.length > 1 && (
          <div className="px-6 py-2.5 border-b border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto">
            <span className="text-xs font-semibold text-slate-400 mr-1 shrink-0">Cited:</span>
            {citedIds.map((pid) => {
              const isCurrent = pid === activeParagraphId;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => onSelectParagraph?.(pid)}
                  className={`text-xs font-bold px-2 py-0.5 rounded-md transition-colors shrink-0 ${
                    isCurrent
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  P{pid}
                </button>
              );
            })}
          </div>
        )}

        {matchingCitation && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 text-xs">
            <div className="flex items-center gap-1.5 font-semibold mb-1">
              {matchingCitation.verified ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Exact quote verified in source text</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <span className="text-amber-700">Paraphrased reference (inspect paragraph below)</span>
                </>
              )}
            </div>
            <p className="text-slate-600">{matchingCitation.claim}</p>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {paragraphs.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-12">
              Source paragraphs are unavailable for this item.
            </p>
          ) : (
            paragraphs.map((para) => {
              const isActive = para.id === activeParagraphId;
              const isCited = citedIds.includes(para.id);
              const startSec = sourceMeta?.timestamps?.[String(para.id)];
              return (
                <div
                  key={para.id}
                  ref={(el) => {
                    paraRefs.current[para.id] = el;
                  }}
                  onClick={() => handleParagraphClick(para.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between mb-,gap-2">
                    <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                        isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {para.label}
                    </span>
                    {startSec !== undefined && sourceMeta?.media_type === 'youtube' && sourceMeta?.video_id && (
                        <a
                          href={`https://www.youtube.com/watch?v=${sourceMeta.video_id}&t=${startSec}s`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 hover:bg-red-600 hover:text-white transition-colors"
                          title={`Jump to ${formatMMSS(startSec)} on YouTube`}
                        >
                          ▶ {formatMMSS(startSec)}
                        </a>
                      )}
                      {startSec !== undefined && sourceMeta?.media_type === 'podcast' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                          ▶ {formatMMSS(startSec)}
                        </span>
                      )}
                    </div>
                    {isCited && !isActive && (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Cited
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {isActive ? renderHighlightedParagraph(para.text, highlightQuote) : para.text}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <div className="px-6 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] text-slate-400">
          <span>Click any passage or use ← / → keys</span>
          <span>Press Esc to close</span>
        </div>
      </aside>
    </div>
  );
}