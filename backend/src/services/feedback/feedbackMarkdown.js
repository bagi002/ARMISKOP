// Markdown sablon za prijavu iz menija pauze (REQ-SW-636).

const TYPE_LABELS = Object.freeze({
  bug: 'Bug',
  improvement: 'Unapredjenje',
  suggestion: 'Predlog'
});

function slugifyTitle(title) {
  return String(title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'prijava';
}

function buildFeedbackFileName({ type, title, createdAt }) {
  const stamp = String(createdAt ?? new Date().toISOString())
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .replace(/Z$/, '');
  return `${stamp}_${type}_${slugifyTitle(title)}.md`;
}

function buildFeedbackMarkdown(entry) {
  const typeLabel = TYPE_LABELS[entry.type] ?? entry.type;
  const solution = String(entry.solution ?? '').trim() || '(nema)';
  const consoleLog = String(entry.consoleLog ?? '').trim();
  const lines = [
    `# [${typeLabel}] ${entry.title}`,
    '',
    `- Datum: ${entry.createdAt}`,
    `- Tip: ${entry.type}`,
    `- Stranica: ${entry.pagePath}`,
    entry.simulationId != null ? `- Simulacija: ${entry.simulationId}` : null,
    '',
    '## Problem',
    '',
    entry.problem,
    '',
    '## Predlog resenja',
    '',
    solution,
    ''
  ];
  if (consoleLog) {
    lines.push('## Konzola pregledaca', '', '```', consoleLog, '```', '');
  }
  return lines.filter((line) => line != null).join('\n');
}

export { TYPE_LABELS, buildFeedbackFileName, buildFeedbackMarkdown, slugifyTitle };
