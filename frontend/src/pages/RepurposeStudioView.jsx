import { useState } from 'react';
import { Wand2, Copy, Check } from 'lucide-react';

const FORMATS = ['LinkedIn Post', 'Social Media Thread', 'Content Brief', 'Article Outline'];
const AUDIENCES = ['General Readers', 'Technical Engineers', 'Executives & Founders', 'Students & Researchers'];

export default function RepurposeStudioView({
  currentSummary,
  historyItems = [],
  sampleItems = [],
  language = 'English',
  onToast,
}) {
  const options = [
    ...(currentSummary
      ? [{ key: 'current', label: `Current Analysis (${language})`, summaryText: currentSummary.summary || '' }]
      : []),
    ...historyItems.map((h) => ({
      key: `hist-${h.history_id}`,
      label: h.source_label || `History #${h.history_id}`,
      summaryText: h.summary_data?.summary || '',
    })),
    ...sampleItems.map((s) => ({
      key: `sample-${s.id}`,
      label: `[Sample] ${s.title}`,
      summaryText: s.summary?.summary || '',
    })),
  ];

  const [selectedKey, setSelectedKey] = useState(options[0]?.key || '');
  const [format, setFormat] = useState(FORMATS[0]);
  const [audience, setAudience] = useState(AUDIENCES[0]);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const activeSource = options.find((o) => o.key === selectedKey) || options[0] || null;

  const handleGenerate = () => {
    const baseSnippet = (activeSource?.summaryText || 'Key research takeaways from the selected source.')
      .replace(/\[P?\d+(?:\s*,\s*P?\d+)*\]/g, '')
      .replace(/[#*`]/g, '')
      .trim()
      .slice(0, 420);

    const generated =
      format === 'LinkedIn Post'
        ? `Key takeaways tailored for ${audience} (${language}):\n\n${baseSnippet}...\n\nWhat stands out most in this analysis? #Research #AI #Insights`
        : format === 'Social Media Thread'
        ? `1/ Thread (${audience}): ${baseSnippet.slice(0, 180)}...\n\n2/ Core detail: Grounded in verified source passages with clear trade-offs.\n\n3/ Takeaway: Review primary citations before acting.`
        : format === 'Content Brief'
        ? `Target Audience: ${audience}\nLanguage: ${language}\nAngle: ${baseSnippet.slice(0, 260)}...\nDeliverable: Structured breakdown with verified citations.`
        : `Outline (${audience}):\nI. Context & Problem Statement\nII. Core Findings — ${baseSnippet.slice(0, 160)}...\nIII. Limitations & Practical Next Steps`;

    setDraft(generated);
    setCopied(false);
    onToast?.(`Generated ${format} preview (simulated local draft)`);
  };

  const handleCopy = async () => {
    if (!draft) return;
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    onToast?.('Copied repurposed draft');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">Repurpose Studio</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Turn analyzed research into structured formats (simulated prototype draft generator).
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">
              Source Analysis
            </label>
            <select
              value={activeSource?.key || ''}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
            >
              {options.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">
              Output Format
            </label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
            >
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">
              Target Audience
            </label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
            >
              {AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
        >
          <Wand2 className="w-4 h-4" />
          <span>Generate Draft</span>
        </button>
      </div>

      {draft && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {format} Preview (Simulated)
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#202D42] text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-[#202D42]/60 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
            {draft}
          </pre>
        </div>
      )}
    </div>
  );
}