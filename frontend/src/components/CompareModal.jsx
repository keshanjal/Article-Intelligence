import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  X,
  GitCompare,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  HelpCircle,
  MessageSquare,
  Send,
  Loader2,
  Layers,
} from 'lucide-react';

function getVisitorIdHeader() {
  try {
    const key = 'ai_visitor_id';
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, id);
    }
    return { 'X-Visitor-Id': id };
  } catch {
    return {};
  }
}

export default function CompareModal({
  isOpen,
  onClose,
  apiBase,
  authToken,
  historyIds,
  language,
  onToast,
}) {
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !authToken || !historyIds || historyIds.length < 2) return;

    const controller = new AbortController();
    setResult(null);
    setChatHistory([]);
    setIsLoading(true);

    fetch(`${apiBase}/api/workspace/compare`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        ...getVisitorIdHeader(),
      },
      body: JSON.stringify({ history_ids: historyIds, target_language: language }),
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.detail || 'Synthesis failed');
        if (!controller.signal.aborted) setResult(data);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          onToast?.(err.message || 'Could not synthesize documents', 'error');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, authToken, historyIds, language, apiBase, onToast]);

  if (!isOpen) return null;

  const docs = result?.documents || [];
  const fpCounts = docs.reduce((acc, d) => {
    if (d.fingerprint) acc[d.fingerprint] = (acc[d.fingerprint] || 0) + 1;
    return acc;
  }, {});

  const handleChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatting) return;
    const q = chatInput.trim();
    setChatInput('');
    setChatHistory((prev) => [...prev, { role: 'user', content: q }]);
    setIsChatting(true);

    try {
      const resp = await fetch(`${apiBase}/api/workspace/compare/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          ...getVisitorIdHeader(),
        },
        body: JSON.stringify({ history_ids: historyIds, question: q, language }),
      });
      const data = await resp.json();
      setChatHistory((prev) => [
        ...prev,
        { role: 'ai', content: resp.ok ? data.answer : `Error: ${data.detail || 'Failed'}` },
      ]);
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { role: 'ai', content: 'Network error during cross-document chat.' },
      ]);
    } finally {
      setIsChatting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Cross-Document Synthesis ({historyIds?.length || 0} Sources)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
            <p className="text-sm font-semibold">
              Synthesizing agreements, contradictions, and unique insights...
            </p>
          </div>
        ) : result ? (
          <>
            {/* Legend of Compared Documents */}
            <div className="flex flex-wrap gap-2">
              {docs.map((doc) => {
                const isSharedSource = doc.fingerprint && fpCounts[doc.fingerprint] > 1;
                return (
                  <span
                    key={doc.doc_id}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800"
                  >
                    <span>
                      [D{doc.doc_id}] {doc.title}
                    </span>
                    {isSharedSource && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700">
                        Same source ×{fpCounts[doc.fingerprint]}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>

            {/* Source Cluster & Outlier Notes */}
            {result.outlier_notes?.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1.5">
                <h3 className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" /> Source Cluster &amp; Outlier Notes
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-xs text-amber-900 dark:text-amber-100">
                  {result.outlier_notes.map((note, i) => (
                    <li key={i}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Executive Synthesis */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 prose prose-sm dark:prose-invert max-w-none">
              <ReactMarkdown>{result.executive_synthesis}</ReactMarkdown>
            </div>

            {/* Agreements & Contradictions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 space-y-2.5">
                <h3 className="text-xs font-bold uppercase text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Key Agreements
                </h3>
                {result.agreements?.length > 0 ? (
                  result.agreements.map((item, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/60 text-xs space-y-1"
                    >
                      <p className="font-bold text-slate-800 dark:text-slate-100">{item.topic}</p>
                      <p className="text-slate-600 dark:text-slate-300">{item.detail}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-3 rounded-lg">
                    No genuine cross-source overlap detected across these documents.
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/60 space-y-2.5">
                <h3 className="text-xs font-bold uppercase text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Contradictions &amp; Divergences
                </h3>
                {result.contradictions?.length > 0 ? (
                  result.contradictions.map((item, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900/60 text-xs space-y-1"
                    >
                      <p className="font-bold text-slate-800 dark:text-slate-100">{item.topic}</p>
                      <p className="text-slate-600 dark:text-slate-300">{item.detail}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-3 rounded-lg">
                    No direct contradictions detected across these sources.
                  </p>
                )}
              </div>
            </div>

            {/* Unique Insights per Document */}
            {result.unique_insights?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" /> Unique Insights by Source
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {result.unique_insights.map((u, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs space-y-1"
                    >
                      <span className="font-bold text-blue-700 dark:text-blue-400">
                        [D{u.doc_id}] {u.doc_title}
                      </span>
                      <p className="text-slate-600 dark:text-slate-300">{u.unique_takeaway}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Open Questions */}
            {result.open_questions?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 text-xs space-y-1">
                <p className="font-bold uppercase text-amber-800 dark:text-amber-300 flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5" /> Open Questions Across Sources
                </p>
                <ul className="list-disc pl-4 text-slate-700 dark:text-slate-200 space-y-1">
                  {result.open_questions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Shared Synthesis Chat */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Ask Across All Selected Documents
              </h3>
              {chatHistory.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3 max-h-56 overflow-y-auto space-y-2.5 text-xs">
                  {chatHistory.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 ${
                          m.role === 'user'
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 prose prose-xs dark:prose-invert'
                        }`}
                      >
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={handleChat} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Compare methodology, pricing, or conclusions across [D1]..[Dn]..."
                  className="flex-1 text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isChatting}
                  className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                >
                  {isChatting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}