#!/usr/bin/env node
// Postavi GitHub Issue type (Task/Bug/Feature) + priority label na migrirane tikete.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { resolveIssueType, resolvePriority } from '../src/services/feedback/feedbackIssueMeta.js';
import { ISSUE_TYPE_IDS, resolveGithubRepo, setIssueTypeByNumber } from '../src/services/feedback/githubIssueClient.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const MAP_PATH = path.join(ROOT, 'Docs', 'feedback', 'migrated', 'issue-map.json');
const PRIORITIES = ['Urgent', 'High', 'Medium', 'Small'];

function resolveToken() {
  return String(process.env.ARMISKOP_GITHUB_TOKEN ?? process.env.GITHUB_TOKEN ?? '').trim();
}

function ghJson(args) {
  const result = spawnSync('gh', args, { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'gh failed').trim());
  }
  return result.stdout ? JSON.parse(result.stdout) : null;
}

function applyViaGh(number, issueType, priority) {
  const repo = resolveGithubRepo();
  const [owner, name] = repo.split('/');
  for (const label of PRIORITIES) {
    spawnSync('gh', ['issue', 'edit', String(number), '--repo', repo, '--remove-label', label], {
      encoding: 'utf8'
    });
  }
  const add = spawnSync('gh', ['issue', 'edit', String(number), '--repo', repo, '--add-label', priority], {
    encoding: 'utf8'
  });
  if (add.status !== 0) {
    throw new Error((add.stderr || add.stdout || 'label failed').trim());
  }
  const idPayload = ghJson([
    'api',
    'graphql',
    '-f',
    `query=query{repository(owner:"${owner}",name:"${name}"){issue(number:${number}){id}}}`
  ]);
  const issueId = idPayload.data.repository.issue.id;
  ghJson([
    'api',
    'graphql',
    '-f',
    'query=mutation($issueId:ID!,$issueTypeId:ID!){updateIssueIssueType(input:{issueId:$issueId,issueTypeId:$issueTypeId}){issue{number issueType{name}}}}',
    '-F',
    `issueId=${issueId}`,
    '-F',
    `issueTypeId=${ISSUE_TYPE_IDS[issueType]}`
  ]);
}

async function applyViaToken(number, issueType, priority, token) {
  const repo = resolveGithubRepo();
  const [owner, name] = repo.split('/');
  const current = await fetch(`https://api.github.com/repos/${owner}/${name}/issues/${number}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'armiskop-feedback'
    }
  }).then((response) => response.json());
  const keep = (current.labels ?? [])
    .map((label) => label.name)
    .filter((label) => !PRIORITIES.includes(label));
  const labels = [...new Set([...keep, 'ticket', 'feedback', priority])];
  const patch = await fetch(`https://api.github.com/repos/${owner}/${name}/issues/${number}`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'armiskop-feedback'
    },
    body: JSON.stringify({ labels })
  });
  if (!patch.ok) {
    const body = await patch.json().catch(() => ({}));
    throw new Error(body.message || `label patch ${patch.status}`);
  }
  await setIssueTypeByNumber({ repo, number, issueType, token });
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const map = JSON.parse(await fs.readFile(MAP_PATH, 'utf8'));
  const token = resolveToken();
  let updated = 0;

  for (const [fileName, meta] of Object.entries(map.issues ?? {})) {
    const issueType = resolveIssueType(meta.type);
    const priority = resolvePriority(meta.priority ?? 'Medium');
    meta.issueType = issueType;
    meta.priority = priority;
    if (dryRun) {
      console.log(`dry-run #${meta.number}: type=${issueType} priority=${priority} (${fileName})`);
      continue;
    }
    if (token) {
      await applyViaToken(meta.number, issueType, priority, token);
    } else {
      applyViaGh(meta.number, issueType, priority);
    }
    updated += 1;
    console.log(`updated #${meta.number}: ${issueType} / ${priority}`);
  }

  if (!dryRun) {
    map.metaAppliedAt = new Date().toISOString();
    await fs.writeFile(MAP_PATH, `${JSON.stringify(map, null, 2)}\n`, 'utf8');
  }
  console.log(`Gotovo. Azurirano: ${updated}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
