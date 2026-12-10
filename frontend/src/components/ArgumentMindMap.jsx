import { useState } from 'react';
import { GitBranch, Target, ThumbsUp, ShieldAlert, Flag, Copy, Check } from 'lucide-react';

function sanitizeMermaidLabel(text) {
  return String(text || '')
    .replace(/"/g, "'")
    .replace(/[[\](){}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildMermaidFlowchart(argumentMap) {
  const lines = ['flowchart TD'];
  lines.push(`  T["Thesis: ${sanitizeMermaidLabel(argumentMap.thesis)}"]`);

  (argumentMap.supporting_points || []).forEach((pt, idx) => {
    lines.push(`  S${idx}["+ ${sanitizeMermaidLabel(pt.label)} (P${pt.paragraph_id})"]`);
    lines.push(`  T --> S${idx}`);
    lines.push(`  S${idx} --> C`);
  });

  (argumentMap.counterarguments || []).forEach((pt, idx) => {
    lines.push(`  X${idx}["- ${sanitizeMermaidLabel(pt.label)} (P${pt.paragraph_id})"]`);
    lines.push(`  T -.-> X${idx}`);
    lines.push(`  X${idx} -.-> C`);
  });

  lines.push(`  C["Conclusion: ${sanitizeMermaidLabel(argumentMap.conclusion)}"]`);
  return lines.join('\n');
}

export default function ArgumentMindMap({ argumentMap, onSelectCitation, onCopySuccess }) {
  const [copiedMermaid, setCopiedMermaid] = useState(false);

  if (!argumentMap || !argumentMap.thesis) return null;

  const supporting = argumentMap.supporting_points || [];
  const counters = argumentMap.counterarguments || [];

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(buildMermaidFlowchart(argumentMap));
      setCopiedMermaid(true);
      onCopySuccess?.('Mermaid diagram copied!');
      setTimeout(() => setCopiedMermaid(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <section className="mt-8 pt-6 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center">
          <GitBranch className="w-4 h-4 mr-2 text-blue-600" />
          Visual Argument Mind Map
        </h3>

        <button
          type="button"
          onClick={handleCopyMermaid}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
          title="Copy as Mermaid flowchart for Notion, Obsidian, or GitHub"
        >
          {copiedMermaid ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-700">Mermaid Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Copy Mermaid</span>
            </>
          )}
        </button>
      </div>

      {/* Root Node: Thesis */}
      <div className="flex flex-col items-center">
        <div className="w-full max-w-2xl p-4 rounded-2xl bg-blue-600 text-white shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-100 mb-1">
            <Target className="w-3.5 h-3.5" />
            Central Thesis
          </div>
          <p className="text-sm sm:text-base font-semibold leading-snug">{argumentMap.thesis}</p>
        </div>

        {/* Vertical Stem */}
        <div className="w-0.5 h-6 bg-slate-300" />

        {/* Horizontal Branch Bar (Desktop) */}
        <div className="hidden md:block w-2/3 h-0.5 bg-slate-300" />

        {/* Two Branches: Supporting vs Counterarguments */}
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 mt-3 md:mt-0">
          {/* Supporting Arguments Column */}
          <div className="flex flex-col items-center">
            <div className="hidden md:block w-0.5 h-4 bg-emerald-300" />
            <div className="w-full rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <ThumbsUp className="w-3.5 h-3.5" />
                Supporting Arguments ({supporting.length})
              </div>
              {supporting.map((node, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-white border border-emerald-200/80 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-800">{node.label}</span>
                    {node.paragraph_id && (
                      <button
                        type="button"
                        onClick={() => onSelectCitation(node.paragraph_id)}
                        className="text-xs font-bold px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white transition-colors shrink-0"
                      >
                        P{node.paragraph_id}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{node.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Counterarguments / Caveats Column */}
          <div className="flex flex-col items-center">
            <div className="hidden md:block w-0.5 h-4 bg-rose-300" />
            <div className="w-full rounded-2xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-800">
                <ShieldAlert className="w-3.5 h-3.5" />
                Counterarguments & Caveats ({counters.length})
              </div>
              {counters.length > 0 ? (
                counters.map((node, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white border border-rose-200/80 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className="text-sm font-bold text-slate-800">{node.label}</span>
                      {node.paragraph_id && (
                        <button
                          type="button"
                          onClick={() => onSelectCitation(node.paragraph_id)}
                          className="text-xs font-bold px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white transition-colors shrink-0"
                        >
                          P{node.paragraph_id}
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{node.detail}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 bg-white/80 rounded-xl p-3 border border-rose-100">
                  No explicit counterarguments or caveats were raised in the source text.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Convergence Stem */}
        <div className="w-0.5 h-6 bg-slate-300" />

        {/* Bottom Node: Conclusion */}
        <div className="w-full max-w-2xl p-4 rounded-2xl bg-slate-800 text-white shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
            <Flag className="w-3.5 h-3.5 text-emerald-400" />
            Conclusion
          </div>
          <p className="text-sm sm:text-base font-medium leading-snug">{argumentMap.conclusion}</p>
        </div>
      </div>
    </section>
  );
}