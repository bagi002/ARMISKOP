import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  BOARD_END,
  BOARD_START,
  buildBoardMarkdown,
  parseTicketMeta,
  refreshFeedbackBoard
} from '../../src/services/feedback/feedbackBoard.js';

// REQ-SW-636: centralna status tabla open / in-progress / closed.

test('parseTicketMeta cita tip, naslov i stranicu', () => {
  const meta = parseTicketMeta(`# [Bug] Prikaz

- Datum: 2026-11-21T21:19:02.355Z
- Tip: bug
- Stranica: /simulations/1/armies
`, 'x_bug_prikaz.md');
  assert.equal(meta.type, 'bug');
  assert.equal(meta.title, 'Prikaz');
  assert.equal(meta.pagePath, '/simulations/1/armies');
});

test('refreshFeedbackBoard puni tablu u README', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'armiskop-feedback-board-'));
  await fs.mkdir(path.join(root, 'open'));
  await fs.mkdir(path.join(root, 'in-progress'));
  await fs.mkdir(path.join(root, 'closed'));
  await fs.writeFile(path.join(root, 'README.md'), '# Test\n\n', 'utf8');
  await fs.writeFile(path.join(root, 'open', '2026-11-22_bug_demo.md'), `# [Bug] Demo

- Tip: bug
- Stranica: /x
`, 'utf8');
  await fs.writeFile(path.join(root, 'closed', '2026-11-21_bug_old.md'), `# [Bug] Stari

- Tip: bug
- Stranica: /y
`, 'utf8');

  const byStatus = await refreshFeedbackBoard(root);
  assert.equal(byStatus.open.length, 1);
  assert.equal(byStatus.closed.length, 1);
  const readme = await fs.readFile(path.join(root, 'README.md'), 'utf8');
  assert.match(readme, new RegExp(BOARD_START));
  assert.match(readme, new RegExp(BOARD_END));
  assert.match(readme, /### Open \(1\)/);
  assert.match(readme, /### Closed \(1\)/);
  assert.match(readme, /Demo/);
  assert.match(buildBoardMarkdown(byStatus), /in-progress/);
});
