import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { refreshFeedbackBoard } from './feedbackBoard.js';
import { buildFeedbackFileName, buildFeedbackMarkdown } from './feedbackMarkdown.js';
import { buildGithubIssueBody } from './feedbackIssueBody.js';
import { GITHUB_PRIORITIES, resolveIssueType, resolvePriority } from './feedbackIssueMeta.js';
import { createGithubIssue, isGithubIssueConfigured, listOpenGithubIssues } from './githubIssueClient.js';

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

function shouldWriteLegacyMarkdown() {
  return process.env.FEEDBACK_WRITE_MD === '1';
}

function cleanText(value, field, { required = true } = {}) {
  const text = String(value ?? '').trim();
  if (required && !text) {
    const error = new Error(`${field} je obavezno.`);
    error.statusCode = 400;
    throw error;
  }
  if (text.length > MAX_TEXT) {
    const error = new Error(`${field} je predugačko (max ${MAX_TEXT}).`);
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
  await fs.mkdir(path.join(root, 'migrated'), { recursive: true });
  return root;
}

// Upis prijave kao GitHub Issue (REQ-SW-636 / REQ-SW-724). MD samo uz FEEDBACK_WRITE_MD=1.
async function submitFeedback(body = {}) {
  const type = String(body.type ?? '').trim();
  if (!ALLOWED_TYPES.has(type)) {
    const error = new Error('Tip mora biti bug, improvement ili suggestion.');
    error.statusCode = 400;
    throw error;
  }

  const consoleRaw = String(body.consoleLog ?? '').trim();
  if (consoleRaw.length > MAX_CONSOLE) {
    const error = new Error(`Konzola je predugačka (max ${MAX_CONSOLE}).`);
    error.statusCode = 400;
    throw error;
  }

  const priority = resolvePriority(body.priority);
  if (body.priority != null && String(body.priority).trim() && !GITHUB_PRIORITIES.includes(priority)) {
    const error = new Error(`Prioritet mora biti jedan od: ${GITHUB_PRIORITIES.join(', ')}.`);
    error.statusCode = 400;
    throw error;
  }

  const entry = {
    type,
    title: cleanText(body.title, 'Naslov'),
    problem: cleanText(body.problem, 'Opis problema'),
    solution: cleanText(body.solution, 'Predlog rješenja', { required: false }),
    pagePath: normalizePagePath(body.pagePath),
    simulationId: normalizeSimulationId(body.simulationId),
    consoleLog: type === 'bug' && consoleRaw ? consoleRaw : '',
    priority,
    issueType: resolveIssueType(type),
    createdAt: new Date().toISOString()
  };

  if (!isGithubIssueConfigured()) {
    const error = new Error(
      'GitHub Issue nije konfigurisan. Podesi ARMISKOP_GITHUB_TOKEN (ili GITHUB_TOKEN) ili prijavi se sa `gh auth login`.'
    );
    error.statusCode = 503;
    error.code = 'GITHUB_ISSUE_NOT_CONFIGURED';
    throw error;
  }

  const issue = await createGithubIssue({
    type: entry.type,
    title: entry.title,
    body: buildGithubIssueBody(entry),
    priority: entry.priority
  });

  let relativePath = null;
  let fileName = null;
  if (shouldWriteLegacyMarkdown()) {
    const root = await ensureFeedbackFolders();
    fileName = buildFeedbackFileName(entry);
    const filePath = path.join(root, 'open', fileName);
    const md = `${buildFeedbackMarkdown(entry)}\n- GitHub Issue: ${issue.url}\n`;
    await fs.writeFile(filePath, md, 'utf8');
    await refreshFeedbackBoard(root);
    relativePath = path.join('Docs', 'feedback', 'open', fileName).replaceAll('\\', '/');
  }

  return {
    ...entry,
    fileName,
    relativePath,
    status: 'open',
    issueNumber: issue.number,
    issueUrl: issue.url,
    issueType: issue.issueType ?? entry.issueType,
    priority: issue.priority ?? entry.priority
  };
}

async function listFeedbackIssues() {
  return listOpenGithubIssues({ limit: 100 });
}

export {
  ALLOWED_TYPES,
  ensureFeedbackFolders,
  feedbackDir,
  feedbackOpenDir,
  listFeedbackIssues,
  submitFeedback
};
