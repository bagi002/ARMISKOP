import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGithubIssueBody, parseLegacyFeedbackMarkdown } from '../src/services/feedback/feedbackIssueBody.js';
import { buildIssueTitle, labelsForType } from '../src/services/feedback/githubIssueClient.js';
import { submitFeedback } from '../src/services/feedback/feedbackService.js';

test('buildGithubIssueBody ukljucuje problem i tip', () => {
  const body = buildGithubIssueBody({
    type: 'bug',
    title: 'X',
    problem: 'Lom',
    solution: 'Fix',
    pagePath: '/simulations/1',
    simulationId: 1,
    createdAt: '2026-11-27T20:00:00.000Z'
  });
  assert.match(body, /Lom/);
  assert.match(body, /`bug`/);
  assert.match(body, /Predlog resenja/);
});

test('parseLegacyFeedbackMarkdown cita MD tiket', () => {
  const parsed = parseLegacyFeedbackMarkdown(`# [Bug] Demo

- Datum: 2026-11-27T12:00:00.000Z
- Tip: bug
- Stranica: /demo
- Simulacija: 9

## Problem

Ne radi.

## Predlog resenja

Popraviti.
`, 'x_bug_demo.md');
  assert.equal(parsed.type, 'bug');
  assert.equal(parsed.title, 'Demo');
  assert.match(parsed.problem, /Ne radi/);
  assert.equal(parsed.simulationId, 9);
});

test('labelsForType i buildIssueTitle', () => {
  assert.deepEqual(labelsForType('improvement'), ['ticket', 'feedback', 'improvement']);
  assert.equal(buildIssueTitle('bug', 'Naslov'), '[bug] Naslov');
});

test('submitFeedback kreira Issue u dry-run rezimu', async () => {
  const previousDry = process.env.GITHUB_ISSUE_DRY_RUN;
  const previousMd = process.env.FEEDBACK_WRITE_MD;
  process.env.GITHUB_ISSUE_DRY_RUN = '1';
  delete process.env.FEEDBACK_WRITE_MD;
  try {
    const data = await submitFeedback({
      type: 'bug',
      title: 'Dry run ticket',
      problem: 'Test problem',
      solution: '',
      pagePath: '/test'
    });
    assert.equal(data.status, 'open');
    assert.ok(data.issueNumber);
    assert.match(data.issueUrl, /\/issues\//);
    assert.equal(data.relativePath, null);
  } finally {
    if (previousDry == null) delete process.env.GITHUB_ISSUE_DRY_RUN;
    else process.env.GITHUB_ISSUE_DRY_RUN = previousDry;
    if (previousMd == null) delete process.env.FEEDBACK_WRITE_MD;
    else process.env.FEEDBACK_WRITE_MD = previousMd;
  }
});
