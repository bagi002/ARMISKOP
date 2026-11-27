import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  buildFeedbackFileName,
  buildFeedbackMarkdown,
  slugifyTitle
} from '../src/services/feedback/feedbackMarkdown.js';
import { feedbackDir, feedbackOpenDir, submitFeedback } from '../src/services/feedback/feedbackService.js';

// REQ-SW-636: upis prijave u Docs/feedback/open/*.md + status tabla.

test('slug i ime fajla: tip + naslov + vrijeme', () => {
  assert.equal(slugifyTitle('  Mapa se  ne otvara! '), 'mapa-se-ne-otvara');
  assert.match(
    buildFeedbackFileName({ type: 'bug', title: 'Mapa se ne otvara', createdAt: '2026-11-21T19:04:00.000Z' }),
    /^2026-11-21_19-04-00-000_bug_mapa-se-ne-otvara\.md$/
  );
});

test('markdown sadrzi tip, stranicu, problem i predlog', () => {
  const md = buildFeedbackMarkdown({
    type: 'improvement',
    title: 'Brzi filter',
    problem: 'Lista je preduga.',
    solution: 'Dodaj pretragu.',
    pagePath: '/simulations/3/armies',
    simulationId: 3,
    createdAt: '2026-11-21T19:04:00.000Z'
  });
  assert.match(md, /# \[Unapredjenje\] Brzi filter/);
  assert.match(md, /Stranica: \/simulations\/3\/armies/);
  assert.match(md, /Simulacija: 3/);
  assert.match(md, /## Problem\n\nLista je preduga\./);
  assert.match(md, /## Predlog resenja\n\nDodaj pretragu\./);
  assert.doesNotMatch(md, /## Konzola pregledaca/);
});

test('bug markdown ukljucuje konzolu pregledaca', () => {
  const md = buildFeedbackMarkdown({
    type: 'bug',
    title: 'Puklo',
    problem: 'Greska.',
    solution: '',
    pagePath: '/',
    simulationId: null,
    consoleLog: '[12:00:00.000] ERROR boom',
    createdAt: '2026-11-21T19:04:00.000Z'
  });
  assert.match(md, /## Konzola pregledaca/);
  assert.match(md, /ERROR boom/);
});

test('submitFeedback upisuje fajl i odbija los tip', async () => {
  const previousMd = process.env.FEEDBACK_WRITE_MD;
  const previousDry = process.env.GITHUB_ISSUE_DRY_RUN;
<<<<<<< HEAD
  // Issue je obavezan; dry-run bez tokena + MD legacy putanja (REQ-SW-724).
=======
>>>>>>> origin/dev
  process.env.FEEDBACK_WRITE_MD = '1';
  process.env.GITHUB_ISSUE_DRY_RUN = '1';
  try {
    await assert.rejects(() => submitFeedback({ type: 'x', title: 'a', problem: 'b' }), /Tip mora biti/);

    const result = await submitFeedback({
      type: 'suggestion',
      title: 'Test prijava podrške',
      problem: 'Opis testa.',
      solution: '',
      pagePath: '/simulations/9/map?tab=fog',
      simulationId: 9
    });

    assert.equal(result.type, 'suggestion');
    assert.equal(result.status, 'open');
    assert.equal(result.pagePath, '/simulations/9/map?tab=fog');
    assert.equal(result.simulationId, 9);
<<<<<<< HEAD
    assert.ok(result.issueNumber);
    assert.match(result.relativePath, /^Docs\/feedback\/open\/.+\.md$/);
=======
    assert.match(result.relativePath, /^Docs\/feedback\/open\/.+\.md$/);
    assert.ok(result.issueNumber);
    assert.match(result.issueUrl, /\/issues\//);
>>>>>>> origin/dev

    const absolute = path.join(feedbackOpenDir(), result.fileName);
    const content = await fs.readFile(absolute, 'utf8');
    assert.match(content, /# \[Predlog\] Test prijava/);
    assert.match(content, /\(nema\)/);
<<<<<<< HEAD
=======
    assert.match(content, /GitHub Issue:/);
>>>>>>> origin/dev
    await fs.unlink(absolute);

    const bug = await submitFeedback({
      type: 'bug',
      title: 'Konzola uz bug',
      problem: 'Puklo u UI.',
      pagePath: '/simulations/1/armies/2',
      simulationId: 1,
      consoleLog: '[21:00:00.001] ERROR TypeError: x'
    });
    const bugPath = path.join(feedbackOpenDir(), bug.fileName);
    const bugMd = await fs.readFile(bugPath, 'utf8');
    assert.match(bugMd, /## Konzola pregledaca/);
    assert.match(bugMd, /TypeError: x/);
    await fs.unlink(bugPath);

    const readme = await fs.readFile(path.join(feedbackDir(), 'README.md'), 'utf8');
    assert.match(readme, /FEEDBACK-BOARD:START/);
    assert.match(readme, /### Closed/);
  } finally {
    if (previousMd == null) delete process.env.FEEDBACK_WRITE_MD;
    else process.env.FEEDBACK_WRITE_MD = previousMd;
    if (previousDry == null) delete process.env.GITHUB_ISSUE_DRY_RUN;
    else process.env.GITHUB_ISSUE_DRY_RUN = previousDry;
  }
});
