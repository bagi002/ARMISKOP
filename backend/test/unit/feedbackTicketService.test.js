import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildFeedbackMarkdown } from '../../src/services/feedback/feedbackMarkdown.js';
import { refreshFeedbackBoard } from '../../src/services/feedback/feedbackBoard.js';
import {
  appendOrReplaceSection,
  buildDoneSection,
  parseTicketContent
} from '../../src/services/feedback/feedbackParse.js';

// REQ-SW-639: parsiranje i zatvaranje tiketa za HTML tablu.

test('parseTicketContent cita problem i sekcije', () => {
  const md = buildFeedbackMarkdown({
    type: 'bug',
    title: 'Prikaz',
    problem: 'Ne vidi se rate.',
    solution: '',
    pagePath: '/x',
    simulationId: 1,
    createdAt: '2026-11-22T10:00:00.000Z',
    consoleLog: 'ERR'
  });
  const withNote = appendOrReplaceSection(md, 'Analiza', '- Treba potvrda UI.');
  const parsed = parseTicketContent(withNote, 'x_bug_prikaz.md', 'in-progress');
  assert.equal(parsed.title, 'Prikaz');
  assert.match(parsed.problem, /Ne vidi se rate/);
  assert.match(parsed.analysis, /Treba potvrda/);
  assert.equal(parsed.hasConsole, undefined);
  assert.ok(parsed.consoleLog.includes('ERR'));
});

test('buildDoneSection dodaje datum', () => {
  const done = buildDoneSection('Uzrok: CSS\nFix: rail');
  assert.match(done, /Uzrok: CSS/);
  assert.match(done, /- Datum: \d{4}-\d{2}-\d{2}/);
});

test('move + resolve tok nad privremenim folderom', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'armiskop-feedback-ticket-'));
  for (const status of ['open', 'in-progress', 'closed']) {
    await fs.mkdir(path.join(root, status));
  }
  await fs.writeFile(path.join(root, 'README.md'), '# T\n\n', 'utf8');

  const fileName = '2026-11-22_bug_demo.md';
  const md = `# [Bug] Demo

- Datum: 2026-11-22T12:00:00.000Z
- Tip: bug
- Stranica: /demo

## Problem

Lom.

## Predlog resenja

(nema)
`;
  await fs.writeFile(path.join(root, 'open', fileName), md, 'utf8');

  // Simulacija move/resolve putem istih helpera + refresh (servis koristi project Docs/).
  const moved = appendOrReplaceSection(md, 'Analiza', 'Ceka odobrenje.');
  await fs.writeFile(path.join(root, 'in-progress', fileName), moved, 'utf8');
  await fs.unlink(path.join(root, 'open', fileName));

  const closed = appendOrReplaceSection(moved, 'Sta je uradjeno', buildDoneSection('Fix: demo'));
  await fs.writeFile(path.join(root, 'closed', fileName), closed, 'utf8');
  await fs.unlink(path.join(root, 'in-progress', fileName));
  await refreshFeedbackBoard(root);

  const readme = await fs.readFile(path.join(root, 'README.md'), 'utf8');
  assert.match(readme, /### Closed \(1\)/);
  assert.match(readme, /Demo/);
  const parsed = parseTicketContent(closed, fileName, 'closed');
  assert.match(parsed.done, /Fix: demo/);
});
