import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule } from '../helpers/frontendDomHarness.js';

// REQ-SW-1405 (#924): dijeljenje GET zahtjeva u toku i zajedničkog zapisa po (partija, sjedište).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { clearInFlightGets, shareInFlightGet } = load('api/sharedGetRequest.js');
const { fetchSimulationById } = load('api/simulationsApi.js');
const { fetchLatestChronicle } = load('api/simulationChronicleApi.js');
const { fetchSimulationMap } = load('api/simulationMapApi.js');
const { invalidateSimulationCache, readSharedRecord, writeSharedRecord } = load('utils/simulationSharedCache.js');

const json = (data) => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });

test('istovremeni GET zahtjevi za istu adresu i sjedište dijele jedan poziv; poslije odgovora ide novi', async (t) => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    return json({ url: String(url), call: calls });
  };
  t.after(() => {
    globalThis.fetch = original;
    clearInFlightGets();
  });

  const [a, b, c] = await Promise.all([
    fetchSimulationById(7),
    fetchSimulationById(7),
    fetchSimulationById(7)
  ]);
  assert.equal(calls, 1);
  assert.equal(a.call, 1);
  assert.equal(b.call, 1);
  assert.equal(c.call, 1);

  const d = await fetchSimulationById(7);
  assert.equal(calls, 2, 'poslije odgovora novi poziv ide na server (nije keš)');
  assert.equal(d.call, 2);

  await Promise.all([fetchLatestChronicle(7), fetchLatestChronicle(7)]);
  await Promise.all([fetchSimulationMap(7), fetchSimulationMap(7)]);
  assert.equal(calls, 4);
});

test('različita sjedišta nikad ne dijele zahtjev u toku ni sačuvan zapis', async (t) => {
  clearInFlightGets();
  invalidateSimulationCache();
  t.after(() => {
    clearInFlightGets();
    invalidateSimulationCache();
  });

  let seq = 0;
  const loadSeat = () => new Promise((resolve) => setTimeout(() => resolve(++seq), 15));
  const [p1, p2] = await Promise.all([
    shareInFlightGet('/simulations/9/map', loadSeat, { simulationId: 9, seat: 1 }),
    shareInFlightGet('/simulations/9/map', loadSeat, { simulationId: 9, seat: 2 })
  ]);
  assert.notEqual(p1, p2, 'različita sjedišta dobijaju svoje zahtjeve');

  writeSharedRecord('latestChronicle', 9, { edition: { turnNumber: 4, owner: 'A' } }, 1);
  assert.equal(readSharedRecord('latestChronicle', 9, 2), null, 'igrač 2 ne vidi Hroniku igrača 1');
  assert.equal(readSharedRecord('latestChronicle', 9, 1).edition.owner, 'A');

  invalidateSimulationCache(9);
  assert.equal(readSharedRecord('latestChronicle', 9, 1), null, 'promjena poteza/mjesta briše zapis');
});

test('prekid jednog pozivaca ne prekida dijeljeni zahtjev drugog pozivaoca', async (t) => {
  clearInFlightGets();
  t.after(() => clearInFlightGets());
  const controller = new AbortController();
  const promiseA = shareInFlightGet(
    '/simulations/5',
    () => new Promise((resolve) => setTimeout(() => resolve({ ok: true }), 20)),
    { simulationId: 5, seat: 1, signal: controller.signal }
  );
  const promiseB = shareInFlightGet(
    '/simulations/5',
    () => { throw new Error('ne smije se ponovo pokrenuti'); },
    { simulationId: 5, seat: 1 }
  );
  controller.abort();
  await assert.rejects(promiseA, /prekinut|AbortError/);
  assert.deepEqual(await promiseB, { ok: true });
});
