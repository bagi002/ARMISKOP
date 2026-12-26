import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1367 (Issue #928): sklopljen red za preuzimanje republike na dnu Pregleda, bez variant="primary", uz GameModal potvrdu.
const fromSrc = (rel) => fileURLToPath(new URL(`../../../frontend/src/${rel}`, import.meta.url));
const Panel = loadFrontendModule(fromSrc('components/state/ConfederationTakeoverPanel.jsx')).default;
const StateOverviewTab = loadFrontendModule(fromSrc('components/state/StateOverviewTab.jsx')).default;
const { StyleScope } = loadFrontendModule(fromSrc('components/komanda/index.js'));
const { MultiplayerProvider } = loadFrontendModule(fromSrc('context/MultiplayerContext.jsx'));

const h = React.createElement;
const TAKEOVER = {
  available: true,
  confederationStateId: 1,
  confederationName: 'FNR Jugoslavija',
  members: [
    { stateId: 2, name: 'NR Hrvatska' },
    { stateId: 3, name: 'NR Slovenija' }
  ]
};
const BASE_RECORD = {
  state: {
    id: 1, name: 'FNR Jugoslavija', budget: 10000, population: 16000000, territories: 255000, color: '#4786AD',
    isConfederation: true, cityCount: 0, unemploymentPercent: 0, unemployed: 0, decliningFactoryCount: 0,
    occupiedCityCount: 0, lastChange: 0
  },
  education: null
};
const BASE_FINANCES = { record: null, error: '', reload() {} };
const jsonRes = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function mockFetch(handler) {
  const requests = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const entry = { url: String(url), method: options.method ?? 'GET', body: options.body ? JSON.parse(options.body) : null };
    requests.push(entry);
    return handler(entry);
  };
  return { requests, restore() { globalThis.fetch = original; } };
}

async function selectMember(container, stateId) {
  const select = container.querySelector('select');
  await React.act(async () => {
    select.value = String(stateId);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

test('sklopljen red ima tačan naslov, nema variant="primary", potvrda čuva fokus na Esc i izvršava tek poslije potvrde', async () => {
  const net = mockFetch(async () => jsonRes({ data: { memberStateId: 3 } }));
  const done = [];
  const view = await mount(h(StyleScope, { active: true }, h(Panel, { simulationId: '7', takeover: TAKEOVER, onDone: (r) => done.push(r) })));
  try {
    const details = view.container.querySelector('details.ks-takeover-row');
    assert.ok(details, 'sklopljeni details red postoji');
    assert.equal(details.getAttribute('open'), null, 'red je podrazumijevano sklopljen');
    assert.equal(details.querySelector('summary')?.textContent, 'Preuzmi republiku (jednom u partiji)');
    assertSameNode(details.querySelector('.variant-primary'), null, 'nema narandžastog primary dugmeta u redu');

    await selectMember(details, 3);
    const trigger = findButton(details, 'Preuzmi republiku');
    assert.ok(trigger?.getAttribute('class')?.includes('variant-secondary'), 'dugme je sekundarno');

    await click(trigger);
    assert.equal(net.requests.length, 0, 'klik ne šalje zahtjev prije potvrde');

    const backdrop = globalThis.document.body.querySelector('.ui-modal-backdrop');
    assert.ok(backdrop, 'GameModal potvrda je otvorena');
    assert.equal(backdrop.getAttribute('data-ui-style'), 'komanda', 'potvrda nasljeđuje Komandni sto');
    assertSameNode(backdrop.querySelector('.variant-primary'), null, 'nema narandžastog primary dugmeta u potvrdi');
    for (const re of [/NR Slovenija/, /FNR Jugoslavija/, /preuzima njena vlada/, /ne može vratiti/]) {
      assert.match(backdrop.textContent, re, String(re));
    }
    assertSameNode(globalThis.document.activeElement, findButton(backdrop, 'Odustani'), 'fokus je na Odustani');

    await press('Escape');
    assertSameNode(globalThis.document.body.querySelector('.ui-modal-backdrop'), null, 'Esc zatvara potvrdu');
    assertSameNode(globalThis.document.activeElement, trigger, 'Esc vraća fokus na dugme');
    assert.equal(net.requests.length, 0, 'Esc ne izvršava preuzimanje');

    await click(trigger);
    await click(findButton(globalThis.document.body.querySelector('.ui-modal-backdrop'), 'Odustani'));
    assertSameNode(globalThis.document.body.querySelector('.ui-modal-backdrop'), null, 'Odustani zatvara potvrdu');
    assertSameNode(globalThis.document.activeElement, trigger, 'Odustani vraća fokus na dugme');
    assert.equal(net.requests.length, 0, 'Odustani ne izvršava preuzimanje');

    await click(trigger);
    await click(findButton(globalThis.document.body.querySelector('.ui-modal-backdrop'), 'Potvrdi preuzimanje'));
    assert.equal(net.requests.length, 1, 'zahtjev se šalje tek poslije potvrde');
    assert.match(net.requests[0].url, /\/simulations\/7\/multiplayer\/confederation-takeover$/);
    assert.deepEqual([net.requests[0].method, net.requests[0].body], ['POST', { memberStateId: 3 }]);
    assert.equal(done[0]?.memberStateId, 3);
    assertSameNode(globalThis.document.body.querySelector('.ui-modal-backdrop'), null, 'modal se zatvara poslije uspjeha');
  } finally {
    await view.unmount();
    net.restore();
  }
});

test('greška servera ostavlja potvrdu otvorenom i prikazuje poruku greške', async () => {
  const net = mockFetch(async () => jsonRes({ message: 'Preuzimanje je već iskorišteno.' }, 409));
  const view = await mount(h(Panel, { simulationId: '7', takeover: TAKEOVER }));
  try {
    await click(findButton(view.container, 'Preuzmi republiku'));
    await click(findButton(globalThis.document.body.querySelector('.ui-modal-backdrop'), 'Potvrdi preuzimanje'));
    const modal = globalThis.document.body.querySelector('.ui-modal-backdrop');
    assert.ok(modal, 'potvrda ostaje otvorena pri grešci');
    assert.match(modal.querySelector('[role="alert"]')?.textContent ?? '', /Preuzimanje je već iskorišteno\./);
  } finally {
    await view.unmount();
    net.restore();
  }
});

test('kad radnja nije moguća, reda nema ni u samom panelu ni na Pregledu (desk i klasični)', async () => {
  for (const takeover of [null, { ...TAKEOVER, available: false }, { ...TAKEOVER, members: [] }]) {
    const view = await mount(h(Panel, { simulationId: '7', takeover }));
    try { assertSameNode(view.container.querySelector('.ks-takeover-row'), null, 'nema reda'); }
    finally { await view.unmount(); }
  }
  const net = mockFetch(async () => jsonRes({ data: {} }));
  try {
    for (const desk of [true, false]) {
      const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(StateOverviewTab, {
        simulationId: '7', record: BASE_RECORD, finances: BASE_FINANCES, statistics: null,
        summary: { stateIds: [1], confederationTakeover: { ...TAKEOVER, available: false } }, isMine: true, desk, onOpenSection() {}
      })));
      try {
        assertSameNode(view.container.querySelector('.ks-takeover-row'), null, `desk=${desk}: nema reda`);
        assert.ok(view.container.querySelector('.so-calm'), `desk=${desk}: mirno stanje je vidljivo`);
      } finally { await view.unmount(); }
    }
  } finally { net.restore(); }
});

test('na Pregledu (desk i klasični) sklopljeni red je na dnu bez variant="primary" dugmeta', async () => {
  const net = mockFetch(async () => jsonRes({ data: {} }));
  try {
    for (const [label, desk, containerSel] of [['desk', true, '.ks-state-brief'], ['classic', false, '.so-grid']]) {
      const node = h(MultiplayerProvider, { simulationId: 7 }, h(StateOverviewTab, {
        simulationId: '7', record: BASE_RECORD, finances: BASE_FINANCES, statistics: null,
        summary: { stateIds: [1], confederationTakeover: TAKEOVER }, isMine: true, desk, onOpenSection() {}
      }));
      const view = await mount(desk ? h(StyleScope, { active: true }, node) : node);
      try {
        const parent = view.container.querySelector(containerSel);
        const row = parent?.querySelector('details.ks-takeover-row');
        assert.ok(row, `${label}: sklopljeni red postoji`);
        assertSameNode(parent.lastChild, row, `${label}: red je na dnu Pregleda`);
        assert.equal(row.querySelector('summary')?.textContent, 'Preuzmi republiku (jednom u partiji)');
        assertSameNode(row.querySelector('.variant-primary'), null, `${label}: nema primary dugmeta`);
      } finally { await view.unmount(); }
    }
  } finally { net.restore(); }
});
