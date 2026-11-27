// Kreiranje GitHub Issues za korisnicke prijave (REQ-SW-636 / REQ-SW-724).
import { spawnSync } from 'node:child_process';
import {
  labelsForIssue,
  resolveIssueType,
  resolvePriority
} from './feedbackIssueMeta.js';

const DEFAULT_REPO = 'bagi002/ARMISKOP';

const ISSUE_TYPE_IDS = Object.freeze({
  Task: 'IT_kwDOBTgl384QLVEe',
  Bug: 'IT_kwDOBTgl384QLVEf',
  Feature: 'IT_kwDOBTgl384QLVEg'
});

function resolveGithubRepo() {
  const fromEnv = String(process.env.ARMISKOP_GITHUB_REPO ?? process.env.GITHUB_REPOSITORY ?? '').trim();
  if (fromEnv) return fromEnv;
  return DEFAULT_REPO;
}

function resolveGithubToken() {
  return String(process.env.ARMISKOP_GITHUB_TOKEN ?? process.env.GITHUB_TOKEN ?? '').trim();
}

function isGithubIssueConfigured() {
  if (process.env.GITHUB_ISSUE_DRY_RUN === '1') return true;
  if (resolveGithubToken()) return true;
  const probe = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8' });
  return probe.status === 0;
}

function buildIssueTitle(type, title) {
  const issueType = resolveIssueType(type);
  return `[${issueType}] ${String(title ?? '').trim()}`.slice(0, 240);
}

function graphql(token, query, variables = {}) {
  return fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'armiskop-feedback'
    },
    body: JSON.stringify({ query, variables })
  }).then(async (response) => {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.errors?.length) {
      const message = payload.errors?.[0]?.message ?? payload.message ?? `GraphQL ${response.status}`;
      const error = new Error(message);
      error.statusCode = 502;
      error.code = 'GITHUB_GRAPHQL_FAILED';
      throw error;
    }
    return payload.data;
  });
}

async function setIssueTypeByNumber({ repo, number, issueType, token }) {
  const typeId = ISSUE_TYPE_IDS[issueType];
  if (!typeId) return;
  const [owner, name] = repo.split('/');
  const data = await graphql(
    token,
    `query($owner:String!, $name:String!, $number:Int!) {
      repository(owner:$owner, name:$name) { issue(number:$number) { id } }
    }`,
    { owner, name, number }
  );
  const issueId = data?.repository?.issue?.id;
  if (!issueId) return;
  await graphql(
    token,
    `mutation($issueId:ID!, $issueTypeId:ID!) {
      updateIssueIssueType(input:{issueId:$issueId, issueTypeId:$issueTypeId}) {
        issue { number issueType { name } }
      }
    }`,
    { issueId, issueTypeId: typeId }
  );
}

async function createIssueViaApi({ repo, title, body, labels, issueType, token }) {
  const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'armiskop-feedback'
    },
    body: JSON.stringify({ title, body, labels })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.message ?? `GitHub API ${response.status}`;
    const error = new Error(`Kreiranje Issue-a nije uspjelo: ${message}`);
    error.statusCode = 502;
    error.code = 'GITHUB_ISSUE_CREATE_FAILED';
    throw error;
  }
  const created = {
    number: payload.number,
    url: payload.html_url,
    title: payload.title,
    state: payload.state,
    issueType,
    priority: labels.find((label) => ['Urgent', 'High', 'Medium', 'Small'].includes(label)) ?? 'Medium'
  };
  try {
    await setIssueTypeByNumber({ repo, number: created.number, issueType, token });
  } catch {
    // Labels/priority already set; type can be fixed later by migration script.
  }
  return created;
}

function createIssueViaGh({ repo, title, body, labels, issueType }) {
  const args = ['issue', 'create', '--repo', repo, '--title', title, '--body', body, '--type', issueType];
  for (const label of labels) {
    args.push('--label', label);
  }
  const result = spawnSync('gh', args, { encoding: 'utf8' });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || 'gh issue create failed').trim();
    const error = new Error(`Kreiranje Issue-a (gh) nije uspjelo: ${detail}`);
    error.statusCode = 502;
    error.code = 'GITHUB_ISSUE_CREATE_FAILED';
    throw error;
  }
  const url = String(result.stdout ?? '').trim().split('\n').filter(Boolean).at(-1) ?? '';
  const match = url.match(/\/issues\/(\d+)\s*$/);
  if (!match) {
    const error = new Error('gh issue create nije vratio URL Issue-a.');
    error.statusCode = 502;
    error.code = 'GITHUB_ISSUE_CREATE_FAILED';
    throw error;
  }
  return {
    number: Number(match[1]),
    url,
    title,
    state: 'open',
    issueType,
    priority: labels.find((label) => ['Urgent', 'High', 'Medium', 'Small'].includes(label)) ?? 'Medium'
  };
}

async function createGithubIssue({ type, title, body, priority } = {}) {
  const repo = resolveGithubRepo();
  const issueType = resolveIssueType(type);
  const resolvedPriority = resolvePriority(priority);
  const issueTitle = buildIssueTitle(type, title);
  const labels = labelsForIssue({ priority: resolvedPriority });
  const text = String(body ?? '').trim();

  if (process.env.GITHUB_ISSUE_DRY_RUN === '1') {
    const number = Number(process.env.GITHUB_ISSUE_DRY_NUMBER ?? 0) || 900000 + Math.floor(Math.random() * 1000);
    return {
      number,
      url: `https://github.com/${repo}/issues/${number}`,
      title: issueTitle,
      state: 'open',
      issueType,
      priority: resolvedPriority,
      dryRun: true
    };
  }

  const token = resolveGithubToken();
  if (token) {
    return createIssueViaApi({
      repo,
      title: issueTitle,
      body: text,
      labels,
      issueType,
      token
    });
  }
  return createIssueViaGh({ repo, title: issueTitle, body: text, labels, issueType });
}

async function listOpenGithubIssues({ limit = 50 } = {}) {
  const repo = resolveGithubRepo();
  if (process.env.GITHUB_ISSUE_DRY_RUN === '1') {
    return { repo, issues: [] };
  }
  const token = resolveGithubToken();
  if (token) {
    const url = new URL(`https://api.github.com/repos/${repo}/issues`);
    url.searchParams.set('state', 'open');
    url.searchParams.set('per_page', String(Math.min(100, limit)));
    const response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'armiskop-feedback'
      }
    });
    const payload = await response.json().catch(() => []);
    if (!response.ok) {
      const error = new Error(payload.message ?? `GitHub API ${response.status}`);
      error.statusCode = 502;
      throw error;
    }
    const issues = (Array.isArray(payload) ? payload : [])
      .filter((item) => !item.pull_request)
      .slice(0, limit)
      .map((item) => ({
        number: item.number,
        title: item.title,
        url: item.html_url,
        labels: (item.labels ?? []).map((label) => label.name),
        state: item.state
      }));
    return { repo, issues };
  }
  const result = spawnSync(
    'gh',
    ['issue', 'list', '--repo', repo, '--state', 'open', '--limit', String(limit), '--json', 'number,title,url,labels,state'],
    { encoding: 'utf8' }
  );
  if (result.status !== 0) {
    const error = new Error((result.stderr || 'gh issue list failed').trim());
    error.statusCode = 502;
    throw error;
  }
  const parsed = JSON.parse(result.stdout || '[]');
  return {
    repo,
    issues: parsed.map((item) => ({
      number: item.number,
      title: item.title,
      url: item.url,
      labels: (item.labels ?? []).map((label) => (typeof label === 'string' ? label : label.name)),
      state: item.state
    }))
  };
}

export {
  ISSUE_TYPE_IDS,
  buildIssueTitle,
  createGithubIssue,
  isGithubIssueConfigured,
  listOpenGithubIssues,
  resolveGithubRepo,
  setIssueTypeByNumber
};
