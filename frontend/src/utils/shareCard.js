export function formatAnalysisCardText({
  title,
  summaryData,
  language,
  length,
  readingLevel,
  lensLabel,
  shareUrl,
}) {
  const summary = summaryData?.summary || '';
  const highlights = summary
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*#>\s]+/, '').replace(/\[P?\d+\]/g, '').trim())
    .filter(Boolean)
    .slice(0, 3);

  const metrics = summaryData?.metrics || {};
  const stats = [
    summaryData?.sentiment && `Sentiment: ${summaryData.sentiment}`,
    summaryData?.tone && `Tone: ${summaryData.tone}`,
    metrics.compression_ratio_pct != null && `Saved: ${metrics.compression_ratio_pct}%`,
  ]
    .filter(Boolean)
    .join(' • ');

  const lines = [
    `📌 *${title || `${language} Analysis`}*`,
    `${lensLabel || 'Quick Brief'} • ${length} • ${readingLevel}`,
    stats && `_${stats}_`,
    '',
    ...highlights.map((h) => `• ${h}`),
  ].filter((l) => l !== undefined && l !== false);

  if (shareUrl) {
    lines.push('', `🔗 Full report: ${shareUrl}`);
  }
  return lines.join('\n');
}