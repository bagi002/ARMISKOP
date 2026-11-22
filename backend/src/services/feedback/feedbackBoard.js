import fs from 'node:fs/promises';
import path from 'node:path';

const BOARD_START = '<!-- FEEDBACK-BOARD:START -->';
const BOARD_END = '<!-- FEEDBACK-BOARD:END -->';
const STATUSES = Object.freeze(['open', 'in-progress', 'closed']);
const STATUS_LABELS = Object.freeze({
  open: 'Open',
  'in-progress': 'In progress',
  closed: 'Closed'
});

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
}

function parseTicketMeta(content, fileName) {
  const titleMatch = content.match(/^#\s+\[[^\]]+\]\s+(.+)$/m);
  const typeMatch = content.match(/^- Tip:\s*(\w+)/m);
  const pageMatch = content.match(/^- Stranica:\s*(.+)$/m);
  const typeFromName = fileName.includes('_bug_')
    ? 'bug'
    : fileName.includes('_improvement_')
      ? 'improvement'
      : fileName.includes('_suggestion_')
        ? 'suggestion'
        : 'other';
  return {
    fileName,
    title: (titleMatch?.[1] ?? fileName).trim(),
    type: (typeMatch?.[1] ?? typeFromName).trim(),
    pagePath: (pageMatch?.[1] ?? '—').trim()
  };
}

async function listTicketFiles(dir) {
  try {
    const names = await fs.readdir(dir);
    return names.filter((name) => name.endsWith('.md') && name !== 'README.md').sort().reverse();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function loadTickets(feedbackRoot, status) {
  const dir = path.join(feedbackRoot, status);
  const files = await listTicketFiles(dir);
  const tickets = [];
  for (const fileName of files) {
    const content = await fs.readFile(path.join(dir, fileName), 'utf8');
    tickets.push(parseTicketMeta(content, fileName));
  }
  return tickets;
}

function renderTable(status, tickets) {
  const folder = status;
  if (tickets.length === 0) {
    return [
      `### ${STATUS_LABELS[status]} (0)`,
      '',
      '_Nema prijava._',
      ''
    ].join('\n');
  }
  const rows = [
    '| Fajl | Tip | Naslov | Stranica |',
    '| --- | --- | --- | --- |',
    ...tickets.map((ticket) => `| [\`${escapeCell(ticket.fileName)}\`](./${folder}/${encodeURI(ticket.fileName)}) | ${escapeCell(ticket.type)} | ${escapeCell(ticket.title)} | \`${escapeCell(ticket.pagePath)}\` |`)
  ];
  return [
    `### ${STATUS_LABELS[status]} (${tickets.length})`,
    '',
    ...rows,
    ''
  ].join('\n');
}

function buildBoardMarkdown(byStatus) {
  const parts = [
    '## Status tabla',
    '',
    `Ažurira se automatski pri novoj prijavi i pri premještanju tiketa. Stanja: \`open\` → \`in-progress\` → \`closed\`.`,
    ''
  ];
  for (const status of STATUSES) {
    parts.push(renderTable(status, byStatus[status] ?? []));
  }
  return parts.join('\n').trimEnd() + '\n';
}

async function refreshFeedbackBoard(feedbackRoot) {
  const byStatus = {};
  for (const status of STATUSES) {
    byStatus[status] = await loadTickets(feedbackRoot, status);
  }
  const board = `${BOARD_START}\n${buildBoardMarkdown(byStatus)}${BOARD_END}`;
  const readmePath = path.join(feedbackRoot, 'README.md');
  let readme = '';
  try {
    readme = await fs.readFile(readmePath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (readme.includes(BOARD_START) && readme.includes(BOARD_END)) {
    readme = readme.replace(
      new RegExp(`${BOARD_START}[\\s\\S]*?${BOARD_END}`),
      board
    );
  } else {
    readme = `${readme.trimEnd()}\n\n${board}\n`;
  }

  await fs.writeFile(readmePath, readme, 'utf8');
  return byStatus;
}

export {
  BOARD_END,
  BOARD_START,
  STATUSES,
  buildBoardMarkdown,
  parseTicketMeta,
  refreshFeedbackBoard
};
