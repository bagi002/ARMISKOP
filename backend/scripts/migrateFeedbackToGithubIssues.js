#!/usr/bin/env node
// Migracija Docs/feedback/open/*.md (sa grana) u GitHub Issues.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGithubIssueBody, parseLegacyFeedbackMarkdown } from '../src/services/feedback/feedbackIssueBody.js';
import { createGithubIssue } from '../src/services/feedback/githubIssueClient.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const MAP_PATH = path.join(ROOT, 'Docs', 'feedback', 'migrated', 'issue-map.json');

function listBranches() {
  const result = spawnSync('git', ['branch', '--format=%(refname:short)'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  if (result.status !== 0) return [];
  return String(result.stdout).split('\n').map((line) => line.trim()).filter(Boolean);
}

function listOpenTicketPaths(branch) {
  const result = spawnSync('git', ['ls-tree', '--name-only', branch, 'Docs/feedback/open/'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  if (result.status !== 0) return [];
  return String(result.stdout)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.endsWith('.md'));
}

function readBlob(branch, filePath) {
  const result = spawnSync('git', ['show', `${branch}:${filePath}`], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 2 * 1024 * 1024
  });
  if (result.status !== 0) return null;
  return result.stdout;
}

function collectCandidates() {
  // Feature branches that hold current open MD tickets. Skip recovery/* and
  // close-fixed (those closed copies must not suppress reopen tickets elsewhere).
  const preferred = [
    'cursor/government-ai-feedback-tickets-9b69',
    'cursor/diplomacy-war-feedback-tickets-b041',
    'cursor/economy-budget-feedback-tickets-1bc7',
    'cursor/military-feedback-tickets-45e0'
  ];
  const existing = new Set(listBranches());
  const branches = preferred.filter((name) => existing.has(name));

  // If a path is in open/ on a preferred branch, migrate it (even if an older
  // closed/ copy exists elsewhere or on the same branch after reopen).
  const byFile = new Map();
  for (const branch of branches) {
    for (const filePath of listOpenTicketPaths(branch)) {
      const base = path.basename(filePath);
      if (byFile.has(base)) continue;
      const content = readBlob(branch, filePath);
      if (!content) continue;
      byFile.set(base, { branch, filePath, content });
    }
  }
  return [...byFile.entries()].map(([fileName, meta]) => ({ fileName, ...meta }));
}

async function loadMap() {
  try {
    const raw = await fs.readFile(MAP_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { migratedAt: null, issues: {} };
  }
}

async function saveMap(map) {
  await fs.mkdir(path.dirname(MAP_PATH), { recursive: true });
  await fs.writeFile(MAP_PATH, `${JSON.stringify(map, null, 2)}\n`, 'utf8');
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const candidates = collectCandidates();
  const map = await loadMap();
  map.issues ??= {};
  const created = [];

  console.log(`Kandidata za migraciju: ${candidates.length}`);
  for (const item of candidates) {
    if (map.issues[item.fileName]?.number) {
      console.log(`skip (vec migriran): ${item.fileName} -> #${map.issues[item.fileName].number}`);
      continue;
    }
    const entry = parseLegacyFeedbackMarkdown(item.content, item.fileName);
    const body = buildGithubIssueBody(entry);
    if (dryRun) {
      console.log(`dry-run: [${entry.type}] ${entry.title} (${item.fileName} @ ${item.branch})`);
      continue;
    }
    const issue = await createGithubIssue({ type: entry.type, title: entry.title, body });
    map.issues[item.fileName] = {
      number: issue.number,
      url: issue.url,
      title: entry.title,
      type: entry.type,
      sourceBranch: item.branch
    };
    created.push(map.issues[item.fileName]);
    console.log(`created #${issue.number}: ${entry.title}`);
    await saveMap(map);
  }

  if (!dryRun) {
    map.migratedAt = new Date().toISOString();
    await saveMap(map);
  }
  console.log(`Gotovo. Novo kreirano: ${created.length}. Mapa: ${path.relative(ROOT, MAP_PATH)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
