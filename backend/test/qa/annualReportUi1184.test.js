import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
await import('../helpers/frontendFakeDom.js');
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');

// REQ-SW-1667, REQ-SW-1668 (Issue #1184): izvještaj vlade i po jedno dugme za svaki ekran na kojem se upozorenje rješava.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const AnnualReport = load('components/government/AnnualReport.jsx').default;
const { resolveTaskTarget } = load('utils/turnTaskTargetsUi.js');

const record = {
  years: [{ year: 1950, value: 0.4 }, { year: 1951, value: 0.2 }],
  latest: {
    year: 1951, value: 0.2, summary: 'Od posljednjeg uloženog EUR vrati se 0,20 EUR.', trend: 'Pada prema prošloj godini.',
    warning: {
      messages: ['Dobrih ulaganja ima premalo.'],
      reasons: [{ key: 'branch', target: 'science', text: 'Fali nova grana.' }, { key: 'company_type', target: 'industry', text: 'Fali vrsta kompanije.' }]
    }
  }
};

test('izvještaj pokazuje kretanje i razloge, a dugme vodi na izabrani ekran', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ data: record }), { headers: { 'Content-Type': 'application/json' } });
  const solved = [];
  try {
    const view = await mount(React.createElement(AnnualReport, { simulationId: 1, stateId: 5, onSolve: (target) => solved.push(target) }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    await click(findButton(document.body, 'Godišnji izvještaj · upozorenje'));
    const text = document.body.textContent;
    ['0,20 EUR', 'Pada prema prošloj godini.', '1950', 'Fali nova grana.', 'Fali vrsta kompanije.'].forEach((part) => assert.ok(text.includes(part), part));
    await click(findButton(document.body, 'Otvori industriju'));
    assert.deepEqual(solved, ['industry']);
    await view?.unmount?.();
  } finally {
    globalThis.fetch = original;
  }
});

test('stavka „Za ovaj potez“ vodi na ekran razloga', () => {
  const path = (type) => resolveTaskTarget({ target: { type, id: 5 }, stateId: 5 }, 1).to;
  assert.match(path('schooling'), /\/states\/5\?tab=government&cabinetPost=education/);
  assert.match(path('industry'), /cabinetPost=industry/);
  assert.match(path('science'), /\/states\/5\?tab=science/);
});
