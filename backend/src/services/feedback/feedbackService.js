import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { refreshFeedbackBoard } from './feedbackBoard.js';
import { buildFeedbackFileName, buildFeedbackMarkdown } from './feedbackMarkdown.js';

const ALLOWED_TYPES = new Set(['bug', 'improvement', 'suggestion']);
const MAX_TEXT = 4000;
const MAX_CONSOLE = 24000;

function projectRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../');
}

function feedbackDir() {
  if (process.env.FEEDBACK_DIR) {
    return path.resolve(process.env.FEEDBACK_DIR);
  }
  return path.join(projectRoot(), 'Docs', 'feedback');
}

function feedbackOpenDir() {
  return path.join(feedbackDir(), 'open');
}

function cleanText(value, field, { required = true } = {}) {
  const text = String(value ?? '').trim();
  if (required && !text) {
    const error = new Error(`${field} je obavezno.`);
    error.statusCode = 400;
    throw error;
  }
  if (text.length > MAX_TEXT) {
    const error = new Error(`${field} je predugacko (max ${MAX_TEXT}).`);
    error.statusCode = 400;
    throw error;
  }
  return text;
}

function normalizePagePath(value) {
  const pagePath = String(value ?? '').trim() || '/';
  if (!pagePath.startsWith('/') || pagePath.length > 500) {
    const error = new Error('Stranica prijave nije validna.');
    error.statusCode = 400;
    throw error;
  }
  return pagePath;
}

function normalizeSimulationId(value) {
  if (value == null || value === '') return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    const error = new Error('simulationId nije validan.');
    error.statusCode = 400;
    throw error;
  }
  return id;
}

async function ensureFeedbackFolders() {
  const root = feedbackDir();
  await fs.mkdir(path.join(root, 'open'), { recursive: true });
  await fs.mkdir(path.join(root, 'in-progress'), { recursive: true });
  await fs.mkdir(path.join(root, 'closed'), { recursive: true });
  return root;
}

// Upis prijave u Docs/feedback/open/*.md i osvježavanje status table u README (REQ-SW-636).
async function submitFeedback(body = {}) {
  const type = String(body.type ?? '').trim();
  if (!ALLOWED_TYPES.has(type)) {
    const error = new Error('Tip mora biti bug, improvement ili suggestion.');
    error.statusCode = 400;
    throw error;
  }

  const consoleRaw = String(body.consoleLog ?? '').trim();
  if (consoleRaw.length > MAX_CONSOLE) {
    const error = new Error(`Konzola je predugacka (max ${MAX_CONSOLE}).`);
    error.statusCode = 400;
    throw error;
  }

  const entry = {
    type,
    title: cleanText(body.title, 'Naslov'),
    problem: cleanText(body.problem, 'Opis problema'),
    solution: cleanText(body.solution, 'Predlog resenja', { required: false }),
    pagePath: normalizePagePath(body.pagePath),
    simulationId: normalizeSimulationId(body.simulationId),
    consoleLog: type === 'bug' && consoleRaw ? consoleRaw : '',
    createdAt: new Date().toISOString()
  };

  const root = await ensureFeedbackFolders();
  const openDir = path.join(root, 'open');
  const fileName = buildFeedbackFileName(entry);
  const filePath = path.join(openDir, fileName);
  await fs.writeFile(filePath, buildFeedbackMarkdown(entry), 'utf8');
  await refreshFeedbackBoard(root);

  return {
    fileName,
    relativePath: path.join('Docs', 'feedback', 'open', fileName).replaceAll('\\', '/'),
    status: 'open',
    ...entry
  };
}

export { ALLOWED_TYPES, ensureFeedbackFolders, feedbackDir, feedbackOpenDir, submitFeedback };
