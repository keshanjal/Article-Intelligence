function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportObsidianMarkdown({ summaryData, title, language, length, readingLevel, lens }) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const frontmatter = [
    '---',
    `title: "${(title || 'Article Intelligence').replace(/"/g, "'")}"`,
    `date: ${dateStr}`,
    `language: ${language}`,
    `length: ${length}`,
    `reading_level: ${readingLevel}`,
    `lens: ${lens}`,
    `sentiment: ${summaryData.sentiment || 'N/A'}`,
    `tone: ${summaryData.tone || 'N/A'}`,
    'tags: [article-intelligence]',
    '---',
    '',
  ].join('\n');

  const sections = [frontmatter, `# ${title || `${language} Analysis`}\n`, summaryData.summary || ''];

  if (summaryData.key_terms?.length > 0) {
    sections.push('\n## Key Vocabulary\n');
    summaryData.key_terms.forEach((kt) => {
      sections.push(`- **${kt.term}**: ${kt.definition}`);
    });
  }

  if (summaryData.citations?.length > 0) {
    sections.push('\n## Grounded Citations\n');
    summaryData.citations.forEach((c) => {
      sections.push(`- **[P${c.paragraph_id}]** ${c.claim}${c.anchor_quote ? ` — _"${c.anchor_quote}"_` : ''}`);
    });
  }

  if (summaryData.entities?.length > 0) {
    sections.push('\n## Key Entities\n| Entity | Type | Context | Source |\n|---|---|---|---|');
    summaryData.entities.forEach((e) => {
      sections.push(`| ${e.name} | ${e.category} | ${e.role_or_context} | P${e.paragraph_id} |`);
    });
  }

  const safeName = (title || `${language}_Analysis`).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 50);
  downloadBlob(sections.join('\n'), `${safeName}.md`, 'text/markdown;charset=utf-8');
}

function escapeCsvCell(val) {
  const str = String(val ?? '').replace(/\r?\n/g, '<br>');
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportAnkiCsv({ summaryData, title }) {
  // Uses Study Companion flashcards when present, otherwise converts Key Vocabulary into active-recall cards
  const studyCards = summaryData?.lens_data?.flashcards;
  const rows =
    Array.isArray(studyCards) && studyCards.length > 0
      ? studyCards.map((c) => [c.front, c.back, 'article-intelligence study-companion'])
      : (summaryData?.key_terms || []).map((kt) => [
          `Define: ${kt.term}`,
          kt.definition,
          'article-intelligence vocabulary',
        ]);

  if (rows.length === 0) return false;

  const csvBody = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const safeName = (title || 'Anki_Flashcards').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 45);
  downloadBlob(csvBody, `${safeName}_Anki.csv`, 'text/csv;charset=utf-8');
  return true;
}

export function formatSlackMrkdwn({ summaryData, title, shareUrl }) {
  const lines = [
    `*${title || 'Article Intelligence Summary'}*`,
    `Sentiment: *${summaryData.sentiment || 'N/A'}* | Tone: *${summaryData.tone || 'N/A'}*`,
    '',
    (summaryData.summary || '').replace(/\*\*(.*?)\*\*/g, '*$1*'),
  ];
  if (shareUrl) {
    lines.push('', `<${shareUrl}|Open Interactive Dashboard>`);
  }
  return lines.join('\n');
}