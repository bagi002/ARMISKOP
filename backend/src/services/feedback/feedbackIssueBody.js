// Tijelo GitHub Issue-a iz forme Podrska / migracije MD tiketa.

function buildGithubIssueBody(entry = {}) {
  const solution = String(entry.solution ?? '').trim() || '(nema)';
  const consoleLog = String(entry.consoleLog ?? '').trim();
  const lines = [
    `**Tip (forma):** \`${entry.type}\``,
    entry.issueType ? `**GitHub type:** \`${entry.issueType}\`` : null,
    entry.priority ? `**Priority:** \`${entry.priority}\`` : null,
    `**Stranica:** \`${entry.pagePath ?? '/'}\``,
    entry.simulationId != null ? `**Simulacija:** ${entry.simulationId}` : null,
    entry.createdAt ? `**Datum:** ${entry.createdAt}` : null,
    entry.sourceFile ? `**Izvorni MD:** \`${entry.sourceFile}\`` : null,
    '',
    '## Problem',
    '',
    String(entry.problem ?? '').trim() || '(nema)',
    '',
    '## Predlog rješenja',
    '',
    solution,
    ''
  ];
  if (consoleLog) {
    lines.push('## Konzola pregledača', '', '```', consoleLog, '```', '');
  }
  lines.push(
    '---',
    '',
    '_Ticket iz ARMISKOP Podrške. Rad: grana sa `dev`, jedan commit po Issue-u, PR u `dev`._'
  );
  return lines.filter((line) => line != null).join('\n');
}

function parseLegacyFeedbackMarkdown(markdown, fileName = '') {
  const text = String(markdown ?? '');
  const titleMatch = text.match(/^#\s*\[([^\]]+)\]\s*(.+)\s*$/m);
  const typeMatch = text.match(/^- Tip:\s*(\w+)/m);
  const pageMatch = text.match(/^- Stranica:\s*(.+)$/m);
  const simMatch = text.match(/^- Simulacija:\s*(\d+)/m);
  const dateMatch = text.match(/^- Datum:\s*(.+)$/m);
  const problemMatch = text.match(/## Problem\s*\n+([\s\S]*?)(?=\n## |\n*$)/);
  const solutionMatch = text.match(/## Predlog (?:rješenja|resenja)\s*\n+([\s\S]*?)(?=\n## |\n*$)/);
  const consoleMatch = text.match(/## Konzola pregleda(?:č|c)a\s*\n+```\n?([\s\S]*?)```/);

  const typeFromFile = String(fileName).includes('_improvement_')
    ? 'improvement'
    : String(fileName).includes('_suggestion_')
      ? 'suggestion'
      : 'bug';

  return {
    type: (typeMatch?.[1] ?? typeFromFile).trim(),
    title: (titleMatch?.[2] ?? fileName.replace(/\.md$/, '')).trim(),
    problem: (problemMatch?.[1] ?? '').trim(),
    solution: (solutionMatch?.[1] ?? '').trim(),
    pagePath: (pageMatch?.[1] ?? '/').trim(),
    simulationId: simMatch ? Number(simMatch[1]) : null,
    createdAt: (dateMatch?.[1] ?? '').trim() || new Date().toISOString(),
    consoleLog: (consoleMatch?.[1] ?? '').trim(),
    sourceFile: fileName
  };
}

export { buildGithubIssueBody, parseLegacyFeedbackMarkdown };
