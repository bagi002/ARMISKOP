import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { findMandateOption } from '../../../shared/government/mandateRegistry.js';
import { describeDraftChange, describePremierPermission } from '../../../frontend/src/utils/defenseMandateDraftUi.js';
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');

const h = React.createElement;
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const Defense = load('components/government/defense/StateDefenseDesk.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const specs = findMandateOption('defense.armyBudgets');
const generals = findMandateOption('defense.generals');
const option = { key: specs.key, label: specs.label, enabled: true, paramSpecs: specs.paramSpecs, params: specs.defaultParams(),
  preview: { actions: ['Plan po sačuvanim procentima'], skipped: [] } };

function button(container, label) {
  const element = findButton(container, label);
  assert.ok(element, label);
  return element;
}

async function changeNumber(input, value) {
  assert.ok(input);
  await React.act(async () => {
    input.type = 'number';
    const previous = input.value;
    input.value = value;
    input._valueTracker?.setValue(previous);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function openMandate(t) {
  const before = globalThis.fetch;
  const posts = [];
  const state = { id: 3, name: 'Republika', playerId: 1 };
  const simulation = { id: 4, name: 'Partija', mode: 'single_player', players: [{ id: 1, name: 'Mira' }], states: [state] };
  const holder = { id: 48, fullName: 'Milena Petrović' };
  const government = { canHaveGovernment: true, posts: [{ post: 'defense', label: 'Odbrana', holder }], candidates: [] };
  let mandate = { holder, isMinisterPost: true, premierMayTune: false, premierTuneEnabled: true, changes: [],
    options: [option, { key: generals.key, label: generals.label, enabled: false, params: generals.defaultParams(), paramSpecs: generals.paramSpecs }] };
  let reject = true;
  const finances = { record: { budgets: { categories: [{ key: 'military', balance: 1850 }] } } };
  localStorage.setItem('armiskop.multiplayer.seat.4', '1');
  globalThis.fetch = async (url, request = {}) => {
    const path = new URL(url).pathname;
    let data = path.endsWith('/simulations/4') ? simulation
      : path.endsWith('/government') ? government : path.endsWith('/mandates/defense') ? mandate : { players: simulation.players, proposals: [] };
    if (request.method === 'POST') {
      const body = JSON.parse(request.body);
      posts.push(body);
      if (path.endsWith('/options/defense.armyBudgets')) {
        if (reject) {
          reject = false;
          return new Response(JSON.stringify({ message: 'Odbijena izmjena zbog novijeg poteza.' }), { status: 409 });
        }
        mandate = { ...mandate, options: [{ ...option, ...body }, mandate.options[1]] };
      } else if (path.endsWith('/settings')) {
        mandate = { ...mandate, ...body };
      }
      data = mandate;
    }
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 4 }, h(Defense, { simulationId: 4, stateId: 3, finances })),
    { path: '/simulations/4/states/3?tab=defense&defenseView=mandate' });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = before;
    localStorage.removeItem('armiskop.multiplayer.seat.4');
  });
  return { view, posts };
}

test('granice i parametri smjernice odgovaraju zajedničkom katalogu', () => {
  const budget = { enabled: false, params: { ...option.params, cycleTurns: '7', warWeight: '3.5' } };
  const change = describeDraftChange(option, budget);
  assert.deepEqual(change.errors, {});
  assert.equal(change.patch.params.cycleTurns, 7);
  assert.equal(change.patch.params.warWeight, 3.5);
  assert.deepEqual(change.changes.map(({ key }) => key), ['enabled', 'cycleTurns', 'warWeight']);
  assert.ok(describeDraftChange(option, { ...budget, params: { ...budget.params, cycleTurns: '20' } }).errors.cycleTurns);
  assert.match(describePremierPermission({ premierMayTune: true, premierTuneEnabled: false }), /trenutno ne dopušta/);
});

test('validacija i greška čuvaju nacrt, potvrda prikazuje posljedice i uspjeh vodi u isti izvještaj', async (t) => {
  const { view, posts } = await openMandate(t);
  const { container } = view;
  const input = () => container.querySelector('input[aria-label="Nacrt — Ciklus raspodjele"]');
  const save = () => button(container, 'Sačuvaj smjernicu');
  await changeNumber(input(), '13');
  assert.match(container.textContent, /Unesi vrijednost od 1 do 12/);
  assert.ok(save().hasAttribute('disabled'));
  await changeNumber(input(), '7');
  await click(button(container, generals.label));
  await click(button(container, specs.label));
  assert.equal(input().value, '7');

  await click(save());
  const dialog = () => document.querySelector('[role="dialog"]');
  assert.match(dialog().textContent, /Ciklus raspodjele · 4 poteza → 7 poteza/);
  await click(button(dialog(), 'Nastavi uređivanje'));
  assert.equal(input().value, '7');
  assert.equal(posts.length, 0);
  await click(save());
  await click(button(dialog(), 'Potvrdi smjernicu'));
  assert.match(container.textContent, /Odbijena izmjena/);
  assert.equal(input().value, '7');
  await click(save());
  await click(button(dialog(), 'Potvrdi smjernicu'));
  assert.equal(posts.length, 2);
  assert.equal(posts[1].params.cycleTurns, 7);
  assert.equal(posts[1].enabled, true);
  assert.match(document.activeElement.textContent, /sačuvana/);
  await click(button(container, 'Otvori izvještaj'));
  const params = new URLSearchParams(view.location.search);
  assert.deepEqual([params.get('defenseView'), params.get('directive')], ['report', 'defense.armyBudgets']);
});

test('dozvola premijeru se potvrđuje kroz postojeću zasebnu radnju', async (t) => {
  const { view, posts } = await openMandate(t);
  const control = view.container.querySelector('.ks-mandate-permission').querySelector('[role="switch"]');
  await React.act(async () => {
    control.type = 'checkbox';
    control.checked = true;
    control._valueTracker?.setValue('false');
    control.dispatchEvent(new Event('click', { bubbles: true }));
  });
  const dialog = document.querySelector('[role="dialog"]');
  assert.ok(dialog);
  assert.match(dialog.textContent, /Premijer dobija dozvolu/);
  await click(button(dialog, 'Potvrdi dozvolu'));
  assert.deepEqual(posts, [{ premierMayTune: true }]);
  assert.match(view.container.textContent, /Premijer može podešavati ovaj mandat/);
});
