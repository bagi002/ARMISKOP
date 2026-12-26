import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

// REQ-SW-639: API lista / move / note / resolve + static board.

async function withFeedbackDir(run) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'armiskop-fb-api-'));
  for (const status of ['open', 'in-progress', 'closed']) {
    await fs.mkdir(path.join(root, status));
  }
  await fs.writeFile(path.join(root, 'README.md'), '# Feedback\n\n', 'utf8');
  const previous = process.env.FEEDBACK_DIR;
  process.env.FEEDBACK_DIR = root;
  try {
    await run(root);
  } finally {
    if (previous == null) delete process.env.FEEDBACK_DIR;
    else process.env.FEEDBACK_DIR = previous;
  }
}

async function startApp() {
  const { default: app } = await import('../../src/app.js');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    server,
    base: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
  };
}

async function json(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    ...options
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

test('feedback board API: lista, move, note, resolve', async () => {
  await withFeedbackDir(async (root) => {
    const fileName = '2026-11-22_12-00-00-000_bug_api-demo.md';
    await fs.writeFile(path.join(root, 'open', fileName), `# [Bug] API demo

- Datum: 2026-11-22T12:00:00.000Z
- Tip: bug
- Stranica: /demo

## Problem

Lom u UI.

## Predlog resenja

(nema)
`, 'utf8');

    const { base, close } = await startApp();
    try {
      const boardPage = await fetch(`${base}/feedback-board/`);
      assert.equal(boardPage.status, 200);
      assert.match(await boardPage.text(), /Feedback board/);

      const listed = await json(base, '/api/feedback');
      assert.equal(listed.status, 200);
      assert.equal(listed.body.data.counts.open, 1);

      const moved = await json(base, `/api/feedback/open/${fileName}/move`, {
        method: 'POST',
        body: JSON.stringify({ to: 'in-progress', note: 'Ceka potvrdu.' })
      });
      assert.equal(moved.status, 200);
      assert.equal(moved.body.data.status, 'in-progress');
      assert.match(moved.body.data.analysis, /Ceka potvrdu/);

      const noted = await json(base, `/api/feedback/in-progress/${fileName}/note`, {
        method: 'POST',
        body: JSON.stringify({ note: 'Odobreno za fix.' })
      });
      assert.equal(noted.status, 200);
      assert.match(noted.body.data.approval, /Odobreno/);

      const resolved = await json(base, `/api/feedback/in-progress/${fileName}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolution: 'Uzrok: X\nFix: Y' })
      });
      assert.equal(resolved.status, 200);
      assert.equal(resolved.body.data.status, 'closed');
      assert.match(resolved.body.data.done, /Fix: Y/);

      const after = await json(base, '/api/feedback');
      assert.equal(after.body.data.counts.open, 0);
      assert.equal(after.body.data.counts['in-progress'], 0);
      assert.equal(after.body.data.counts.closed, 1);

      const readme = await fs.readFile(path.join(root, 'README.md'), 'utf8');
      assert.match(readme, /### Closed \(1\)/);
    } finally {
      await close();
    }
  });
});
