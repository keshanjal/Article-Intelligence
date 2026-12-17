import { useState } from 'react';
import { GitCompare, Send, Loader2, CheckSquare, Square } from 'lucide-react';

export default function CrossDocumentView({
  apiBase,
  authToken,
  historyItems = [],
  language = 'English',
  onOpenAuth,
  onToast,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [question, setQuestion] = useState('');
  const [isComparing, setIsComparing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [result, setResult] = useState(null);
  const [chatAnswer, setChatAnswer] = useState('');

  const toggleId = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 5
        ? [...prev, id]
        : prev
    );
  };

  const handleSynthesize = async () => {
    if (!authToken) {
      onOpenAuth?.();
      return;
    }
    if (selectedIds.length < 2) return;

    setIsComparing(true);
    setChatAnswer('');
    try {
      const res = await fetch(`${apiBase}/api/workspace/compare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          history_ids: selectedIds,
          target_language: language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Cross-document synthesis failed');
      setResult(data);
      onToast?.('Cross-document synthesis ready');
    } catch (err) {
      onToast?.(err.message || 'Synthesis failed', 'error');
    } finally {
      setIsComparing(false);
    }
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim() || selectedIds.length < 2 || !authToken) return;
    setIsAsking(true);
    try {
      const res = await fetch(`${apiBase}/api/workspace/compare/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          history_ids: selectedIds,
          question: question.trim(),
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Cross-document Q&A failed');
      setChatAnswer(data.answer || '');
    } catch (err) {
      onToast?.(err.message || 'Question failed', 'error');
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          Cross-Document Research
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Select 2 to 5 saved history analyses to compare agreements, contradictions, unique takeaways, and cluster notes.
        </p>
      </div>

      {!authToken ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Sign in to compare your saved analyses
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Sign In
          </button>
        </div>
      ) : historyItems.length < 2 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-8 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            At least 2 saved history items are required for cross-document synthesis
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Run analyses while signed in to build your history library.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select Sources ({selectedIds.length}/5 selected)
              </span>
              <button
                type="button"
                disabled={selectedIds.length < 2 || isComparing}
                onClick={handleSynthesize}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                {isComparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
                <span>Synthesize Selected</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {historyItems.map((item) => {
                const checked = selectedIds.includes(item.history_id);
                return (
                  <button
                    key={item.history_id}
                    type="button"
                    onClick={() => toggleId(item.history_id)}
                    className={`text-left p-3 rounded-xl border flex items-start gap-2.5 transition-colors ${
                      checked
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.source_label || `Analysis #${item.history_id}`}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.source_type} • {item.language} • {(item.lens || 'quick_brief').replace('_', ' ')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {result && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-5">
              {result.cluster_notes && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
                  <strong className="font-bold">Cluster &amp; Outlier Notes:</strong> {result.cluster_notes}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Agreements
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                    {(result.agreements || []).length > 0 ? (
                      result.agreements.map((a, i) => <li key={i}>{typeof a === 'string' ? a : a.point || JSON.stringify(a)}</li>)
                    ) : (
                      <li className="list-none -ml-4 text-slate-500">No shared agreements noted.</li>
                    )}
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Contradictions
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                    {(result.contradictions || []).length > 0 ? (
                      result.contradictions.map((c, i) => <li key={i}>{typeof c === 'string' ? c : c.point || c.topic || JSON.stringify(c)}</li>)
                    ) : (
                      <li className="list-none -ml-4 text-slate-500">No direct contradictions noted.</li>
                    )}
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Unique Insights
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                    {(result.unique_insights || []).length > 0 ? (
                      result.unique_insights.map((u, i) => <li key={i}>{typeof u === 'string' ? u : u.insight || u.point || JSON.stringify(u)}</li>)
                    ) : (
                      <li className="list-none -ml-4 text-slate-500">No unique takeaways listed.</li>
                    )}
                  </ul>
                </div>
              </div>

              <form onSubmit={handleAsk} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Ask Across Selected Documents
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Compare key claims or ask a question across [D1]...[Dn]..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!question.trim() || isAsking}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {isAsking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>Ask</span>
                  </button>
                </div>
                {chatAnswer && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#202D42] border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                    {chatAnswer}
                  </div>
                )}
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}