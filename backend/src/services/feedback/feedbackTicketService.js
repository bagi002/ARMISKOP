import fs from 'node:fs/promises';
import path from 'node:path';
import { refreshFeedbackBoard, STATUSES } from './feedbackBoard.js';
import {
  appendOrReplaceSection,
  buildDoneSection,
  parseTicketContent
} from './feedbackParse.js';
import { ensureFeedbackFolders } from './feedbackService.js';

const FILE_RE = /^[\w.\-]+\.md$/;
const MAX_NOTE = 4000;

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertStatus(status) {
  if (!STATUSES.includes(status)) {
    throw httpError('Status mora biti open, in-progress ili closed.');
  }
  return status;
}

function assertFileName(fileName) {
  const name = String(fileName ?? '').trim();
  if (!FILE_RE.test(name) || name.includes('..')) {
    throw httpError('Ime fajla nije validno.');
  }
  return name;
}

function cleanNote(value, field) {
  const text = String(value ?? '').trim();
  if (!text) throw httpError(`${field} je obavezno.`);
  if (text.length > MAX_NOTE) throw httpError(`${field} je predugacko (max ${MAX_NOTE}).`);
  return text;
}

async function ticketPath(status, fileName) {
  const root = await ensureFeedbackFolders();
  return {
    root,
    dir: path.join(root, status),
    filePath: path.join(root, status, fileName)
  };
}

async function readTicket(status, fileName) {
  assertStatus(status);
  const safeName = assertFileName(fileName);
  const { filePath } = await ticketPath(status, safeName);
  let content;
  try {
    content = await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw httpError('Tiket nije pronadjen.', 404);
    throw error;
  }
  return { fileName: safeName, status, content, filePath };
}

async function listStatusTickets(status) {
  const { dir } = await ticketPath(status, 'x.md');
  let names = [];
  try {
    names = (await fs.readdir(dir)).filter((name) => name.endsWith('.md')).sort().reverse();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const tickets = [];
  for (const fileName of names) {
    const content = await fs.readFile(path.join(dir, fileName), 'utf8');
    const parsed = parseTicketContent(content, fileName, status);
    const { raw, consoleLog, ...summary } = parsed;
    tickets.push({
      ...summary,
      hasConsole: Boolean(consoleLog)
    });
  }
  return tickets;
}

// Lista svih statusa za HTML tablu (REQ-SW-639).
async function listFeedbackBoard() {
  const byStatus = {};
  for (const status of STATUSES) {
    byStatus[status] = await listStatusTickets(status);
  }
  return {
    statuses: STATUSES,
    counts: Object.fromEntries(STATUSES.map((status) => [status, byStatus[status].length])),
    tickets: byStatus
  };
}

async function getFeedbackTicket(status, fileName) {
  const { content, fileName: safeName, status: safeStatus } = await readTicket(status, fileName);
  return parseTicketContent(content, safeName, safeStatus);
}

async function moveFeedbackTicket(status, fileName, { to, note } = {}) {
  const from = assertStatus(status);
  const target = assertStatus(to);
  if (from === target) throw httpError('Ciljni status je isti kao trenutni.');
  if (from === 'closed') throw httpError('Zatvoreni tiket se ne premjesta ovim API-jem.');
  if (target === 'closed') {
    throw httpError('Za zatvaranje koristi resolve (potvrda resenja).');
  }

  const { content, fileName: safeName, filePath } = await readTicket(from, fileName);
  let next = content;
  if (note != null && String(note).trim()) {
    const heading = target === 'in-progress' ? 'Analiza' : 'Napomena';
    next = appendOrReplaceSection(next, heading, cleanNote(note, 'Opis'));
  }

  const root = await ensureFeedbackFolders();
  const dest = path.join(root, target, safeName);
  try {
    await fs.access(dest);
    throw httpError('Tiket sa istim imenom vec postoji u ciljnom folderu.');
  } catch (error) {
    if (error.statusCode) throw error;
    if (error.code !== 'ENOENT') throw error;
  }

  await fs.writeFile(dest, next.endsWith('\n') ? next : `${next}\n`, 'utf8');
  await fs.unlink(filePath);
  await refreshFeedbackBoard(root);
  return parseTicketContent(next, safeName, target);
}

async function appendFeedbackNote(status, fileName, { note, heading } = {}) {
  const safeStatus = assertStatus(status);
  if (safeStatus !== 'in-progress' && safeStatus !== 'open') {
    throw httpError('Napomena se dodaje samo na open ili in-progress.');
  }
  const text = cleanNote(note, 'Opis');
  const section = String(heading ?? 'Odobrenje / napomena').trim() || 'Odobrenje / napomena';
  const { content, fileName: safeName, filePath } = await readTicket(safeStatus, fileName);
  const next = appendOrReplaceSection(content, section, text);
  await fs.writeFile(filePath, next, 'utf8');
  await refreshFeedbackBoard(await ensureFeedbackFolders());
  return parseTicketContent(next, safeName, safeStatus);
}

async function resolveFeedbackTicket(status, fileName, { resolution } = {}) {
  const from = assertStatus(status);
  if (from !== 'in-progress' && from !== 'open') {
    throw httpError('Resenje se potvrdjuje iz open ili in-progress.');
  }
  const doneBody = buildDoneSection(cleanNote(resolution, 'Sta je uradjeno'));
  const { content, fileName: safeName, filePath } = await readTicket(from, fileName);
  const next = appendOrReplaceSection(content, 'Sta je uradjeno', doneBody);
  const root = await ensureFeedbackFolders();
  const dest = path.join(root, 'closed', safeName);
  try {
    await fs.access(dest);
    throw httpError('Tiket sa istim imenom vec postoji u closed/.');
  } catch (error) {
    if (error.statusCode) throw error;
    if (error.code !== 'ENOENT') throw error;
  }
  await fs.writeFile(dest, next.endsWith('\n') ? next : `${next}\n`, 'utf8');
  await fs.unlink(filePath);
  await refreshFeedbackBoard(root);
  return parseTicketContent(next, safeName, 'closed');
}

export {
  appendFeedbackNote,
  getFeedbackTicket,
  listFeedbackBoard,
  moveFeedbackTicket,
  resolveFeedbackTicket
};
