import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #790 (REQ-SW-1323): novac u HUD-u prati izmjene tokom poteza, a iznos i promjena dolaze iz istog zapisa.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { SIMULATION_CHANGED_EVENT, isSimulationChange } = load('utils/simulationChangeEvents.js');
const { installMultiplayerFetch } = load('utils/multiplayerSeat.js');
const useShellSimulation = load('hooks/useShellSimulation.js').default;
const DeskTreasury = load('components/shell/DeskTreasury.jsx').default;
const h = React.createElement;
// Lažni DOM nema globalni dispatchEvent; događaj ide kroz dokument do slušalaca na globalThis.
globalThis.dispatchEvent ??= (event) => document.documentElement.dispatchEvent(event);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const json = (data) => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });

test('izmjena partije javlja signal; čitanje, sjedišta, spremnost i kraj poteza ne', () => {
  assert.equal(isSimulationChange('POST', '/api/simulations/4/cities/9/universities'), true);
  assert.equal(isSimulationChange('patch', '/api/simulations/4/states/2'), true);
  assert.equal(isSimulationChange('GET', '/api/simulations/4/states/2/finances'), false);
  assert.equal(isSimulationChange('POST', '/api/simulations/4/multiplayer/ready'), false);
  assert.equal(isSimulationChange('POST', '/api/simulations/4/next-turn'), false);
});

test('omotač fetch-a poslije uspješne izmjene javlja koja je partija promijenjena', async (t) => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, init = {}) => new Response('{}', { status: init.method === 'DELETE' ? 409 : 200 });
  installMultiplayerFetch();
  const seen = [];
  const listener = (event) => seen.push(event.detail.simulationId);
  globalThis.addEventListener(SIMULATION_CHANGED_EVENT, listener);
  t.after(() => {
    globalThis.removeEventListener(SIMULATION_CHANGED_EVENT, listener);
    globalThis.fetch = original;
  });
  await globalThis.fetch('/api/simulations/4/cities/9/factories', { method: 'POST', body: '{}' });
  await globalThis.fetch('/api/simulations/4/states/2', {});
  await globalThis.fetch('/api/simulations/4/armies/3', { method: 'DELETE' });
  assert.deepEqual(seen, [4], 'samo uspješna izmjena, ne čitanje ni odbijena radnja');
});

test('okvir igre ponovo čita partiju poslije izmjene, a HUD prikazuje novi iznos i promjenu', async (t) => {
  const original = globalThis.fetch;
  let budget = 2080222;
  let reads = 0;
  globalThis.fetch = async (url) => {
    const path = new URL(url, 'http://local').pathname;
    if (path.endsWith('/finances')) {
      return json({ state: { id: 2, budget }, incomeForecast: { total: 300 }, obligations: { total: 100 } });
    }
    reads += 1;
    return json({ id: 4, name: 'Partija', states: [{ id: 2, startingBudgetEur: budget }] });
  };
  t.after(() => { globalThis.fetch = original; });

  function Probe() {
    const { simulation } = useShellSimulation(4);
    const current = simulation?.states?.[0]?.startingBudgetEur;
    return h(DeskTreasury, { simulationId: 4, stateId: 2, budget: current, turnNumber: 1, label: 'U kasama' });
  }
  const view = await mount(h(Probe));
  t.after(() => view.unmount());
  await React.act(async () => { await wait(20); });
  assert.equal(reads, 1);
  assert.match(view.container.textContent, /2\.080\.222/);
  assert.match(view.container.textContent, /\+200/);

  budget = 830000;
  await React.act(async () => {
    globalThis.dispatchEvent(new CustomEvent(SIMULATION_CHANGED_EVENT, { detail: { simulationId: 7 } }));
    globalThis.dispatchEvent(new CustomEvent(SIMULATION_CHANGED_EVENT, { detail: { simulationId: 4 } }));
    globalThis.dispatchEvent(new CustomEvent(SIMULATION_CHANGED_EVENT, { detail: { simulationId: 4 } }));
    await wait(500);
  });
  assert.equal(reads, 2, 'dvije izmjene zaredom daju jedno očitavanje; druga partija ne');
  assert.match(view.container.textContent, /830\.000/);
  assert.doesNotMatch(view.container.textContent, /2\.080\.222/);
});
