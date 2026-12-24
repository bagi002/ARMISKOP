// Parsiranje MD prijava za listu i detalj (REQ-SW-639).

// Prvi naslov je važeći; stari bez kvačica ostaju čitljivi u ranije sačuvanim prijavama (REQ-SW-1437).
const SECTION_ALIASES = Object.freeze({
  problem: ['Problem'],
  solution: ['Predlog rješenja', 'Predlog resenja'],
  consoleLog: ['Konzola pregledača', 'Konzola pregledaca'],
  clarifications: ['Potrebna razjašnjenja', 'Potrebna razjasnjenja'],
  analysis: ['Analiza'],
  related: ['Povezani tiket'],
  regressionWhy: ['Zašto prvi fix nije držao', 'Zasto prvi fix nije drzao'],
  done: ['Šta je urađeno', 'Sta je uradjeno'],
  approval: ['Odobrenje / napomena', 'Odobrenje', 'Napomena']
});

function parseMetaLines(content) {
  const pick = (label) => {
    const match = content.match(new RegExp(`^- ${label}:\\s*(.+)$`, 'm'));
    return match ? match[1].trim() : null;
  };
  return {
    createdAt: pick('Datum'),
    type: pick('Tip'),
    pagePath: pick('Stranica'),
    simulationId: pick('Simulacija')
  };
}

function extractSection(content, headings) {
  for (const heading of headings) {
    const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`##\\s+${escaped}\\s*\\n([\\s\\S]*?)(?=\\n##\\s+|$)`, 'i');
    const match = content.match(re);
    if (match) return match[1].trim();
  }
  return '';
}

function parseTicketContent(content, fileName, status) {
  const titleMatch = content.match(/^#\s+\[[^\]]+\]\s+(.+)$/m);
  const meta = parseMetaLines(content);
  const typeFromName = fileName.includes('_bug_')
    ? 'bug'
    : fileName.includes('_improvement_')
      ? 'improvement'
      : fileName.includes('_suggestion_')
        ? 'suggestion'
        : 'other';
  const sections = {};
  for (const [key, headings] of Object.entries(SECTION_ALIASES)) {
    sections[key] = extractSection(content, headings);
  }
  const problem = sections.problem;
  return {
    fileName,
    status,
    title: (titleMatch?.[1] ?? fileName).trim(),
    type: (meta.type ?? typeFromName).trim(),
    pagePath: (meta.pagePath ?? '—').trim(),
    simulationId: meta.simulationId,
    createdAt: meta.createdAt,
    problem,
    problemPreview: problem.replace(/\s+/g, ' ').trim().slice(0, 160),
    solution: sections.solution,
    consoleLog: sections.consoleLog.replace(/^```|```$/g, '').trim(),
    clarifications: sections.clarifications,
    analysis: sections.analysis,
    approval: sections.approval,
    related: sections.related,
    regressionWhy: sections.regressionWhy,
    done: sections.done,
    raw: content
  };
}

function appendOrReplaceSection(content, heading, body) {
  const text = String(body ?? '').trim();
  if (!text) return content;
  const block = `## ${heading}\n\n${text}\n`;
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`##\\s+${escaped}\\s*\\n[\\s\\S]*?(?=\\n##\\s+|$)`, 'i');
  if (re.test(content)) {
    return content.replace(re, block).replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
  }
  return `${content.trimEnd()}\n\n${block}`;
}

function buildDoneSection(resolution) {
  const today = new Date().toISOString().slice(0, 10);
  const lines = String(resolution)
    .trim()
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (line.startsWith('-') ? line : `- ${line}`));
  if (!lines.some((line) => /datum:/i.test(line))) {
    lines.push(`- Datum: ${today}`);
  }
  return lines.join('\n');
}

export {
  SECTION_ALIASES,
  appendOrReplaceSection,
  buildDoneSection,
  extractSection,
  parseTicketContent
};
