import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

const Card = loadFrontendModule(fileURLToPath(new URL(
  '../../../frontend/src/components/confederation/ConfederationDissolutionCard.jsx', import.meta.url
))).default;
const endpoint = '/simulations/1/states/1/confederation-dissolution';
const path = '/simulations/1/states/1?tab=relations&with=2&filter=all';
const members = [{ stateId: 1, name: 'Alfa', seats: 7 }, { stateId: 2, name: 'Beta', seats: 3 }];
const round = {
  id: 7, turn: 3, proposerId: 2, members, votes: { 2: 'yes' },
  note: 'Obrazloženje ponude', tally: { yes: 3, no: 0, open: 7, needed: 6, total: 10 },
  terms: { successorId: 1, treasury: [{ memberId: 2, percent: 40 }], armies: [], units: [], weapons: [], obligations: [], clauses: 'Duga završena odredba' },
  inventory: { armies: [], units: [], weapons: [], obligations: [] }
};

async function show(t, record) {
  const fetch = globalThis.fetch;
  const respond = holdFetch();
  const props = { simulationId: 1, simulation: { turnNumber: 4, currentYear: 1951, currentMonth: 1 }, state: { id: 1 } };
  const view = await mount(React.createElement(Card, props), { path });
  t.after(async () => { await view.unmount(); globalThis.fetch = fetch; });
  await respond('GET', endpoint, { data: record });
  return view;
}

function report() {
  return globalThis.document.body.querySelector('[role="dialog"]');
}

for (const [status, label] of Object.entries({ applied: 'Primijenjeno', rejected: 'Odbijeno', expired: 'Isteklo', cancelled: 'Otkazano' })) {
  test(`završeni krug prikazuje samo sažetak i vraća fokus iz izvještaja — ${label}`, async (t) => {
    const outcome = status === 'applied' ? { appliedTurn: 4 } : null;
    const view = await show(t, { membership: null, rounds: [{ ...round, status, outcome }] });
    assert.ok(view.container.textContent.includes(label));
    assert.match(view.container.textContent, outcome ? /Primjena 01\/1951/ : /Ponuda 10\/1950/);
    assert.doesNotMatch(view.container.textContent, /Obrazloženje|Duga završena odredba|Trezor/);

    const trigger = findButton(view.container, 'Otvori izvještaj');
    await click(trigger);
    const dialog = report();
    assert.ok(dialog);
    assert.match(dialog.textContent, /Obrazloženje ponude/);
    assert.match(dialog.textContent, /Duga završena odredba/);
    assert.match(dialog.textContent, /Trezor: Beta 40%/);
    assert.match(dialog.textContent, /Beta \(3\) · za/);
    assert.doesNotMatch(dialog.textContent, /Glasaj za|Glasaj protiv|Podnesi veto/);

    await press('Escape');
    assert.ok(!report());
    assertSameNode(globalThis.document.activeElement, trigger);
    assert.equal(view.location.pathname + view.location.search, path);
  });
}

test('aktivno glasanje zadržava radnje i ovlašćenja, a stara ponuda ostaje u izvještaju', async (t) => {
  const view = await show(t, {
    membership: { id: 3 }, members, canVeto: false,
    rounds: [{ ...round, status: 'voting' }, { ...round, id: 6, status: 'superseded' }]
  });
  await click(findButton(view.container, 'Pregledaj uslove i glasaj'));
  const dialog = report();
  assert.ok(findButton(dialog, 'Glasaj za'));
  assert.ok(findButton(dialog, 'Glasaj protiv'));
  assert.ok(findButton(dialog, 'Predloži izmjene'));
  assert.ok(!findButton(dialog, 'Podnesi veto'));
  assert.match(dialog.textContent, /Ponuda #6 · Zamijenjeno kontra-ponudom/);
  await click(findButton(dialog, 'Nazad na Odnose'));
  assert.ok(!report());
  assert.equal(view.location.pathname + view.location.search, path);
});

test('primijenjeni zapis iz stare partije pokazuje datum ponude', async (t) => {
  const view = await show(t, { membership: null, rounds: [{ ...round, status: 'applied', outcome: {} }] });
  assert.match(view.container.textContent, /Primijenjeno · Ponuda 10\/1950/);
});
