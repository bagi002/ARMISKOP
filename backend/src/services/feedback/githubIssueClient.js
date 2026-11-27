// Kreiranje GitHub Issues za korisnicke prijave (REQ-SW-636 / REQ-SW-724).
import { spawnSync } from 'node:child_process';

const DEFAULT_REPO = 'bagi002/ARMISKOP';
const TYPE_LABELS = Object.freeze({
  bug: 'bug',
  improvement: 'improvement',
  suggestion: 'suggestion'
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
  const prefix = TYPE_LABELS[type] ? `[${type}] ` : '';
  return `${prefix}${String(title ?? '').trim()}`.slice(0, 240);
}

function labelsForType(type) {
  const label = TYPE_LABELS[type];
  return label ? ['ticket', 'feedback', label] : ['ticket', 'feedback'];
}

async function createIssueViaApi({ repo, title, body, labels, token }) {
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
    error.statusCode = response.status >= 400 && response.status < 500 ? 502 : 502;
    error.code = 'GITHUB_ISSUE_CREATE_FAILED';
    throw error;
  }
  return {
    number: payload.number,
    url: payload.html_url,
    title: payload.title,
    state: payload.state
  };
}

function createIssueViaGh({ repo, title, body, labels }) {
  const args = ['issue', 'create', '--repo', repo, '--title', title, '--body', body];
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
  return { number: Number(match[1]), url, title, state: 'open' };
}

async function createGithubIssue({ type, title, body }) {
  const repo = resolveGithubRepo();
  const issueTitle = buildIssueTitle(type, title);
  const labels = labelsForType(type);
  const text = String(body ?? '').trim();

  if (process.env.GITHUB_ISSUE_DRY_RUN === '1') {
    const number = Number(process.env.GITHUB_ISSUE_DRY_NUMBER ?? 0) || 900000 + Math.floor(Math.random() * 1000);
    return {
      number,
      url: `https://github.com/${repo}/issues/${number}`,
      title: issueTitle,
      state: 'open',
      dryRun: true
    };
  }

  const token = resolveGithubToken();
  if (token) {
    return createIssueViaApi({ repo, title: issueTitle, body: text, labels, token });
  }
  return createIssueViaGh({ repo, title: issueTitle, body: text, labels });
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
  TYPE_LABELS,
  buildIssueTitle,
  createGithubIssue,
  isGithubIssueConfigured,
  labelsForType,
  listOpenGithubIssues,
  resolveGithubRepo
};
