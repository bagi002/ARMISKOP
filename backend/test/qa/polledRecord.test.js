import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';
import { createRequestLog, runHooks, settle } from '../helpers/hookTestRunner.js';

// REQ-SW-1187 (Issue #560): povremeno očitavanje čekaonice i izbora igrača pod sporom vezom.
const usePolledRecord = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/hooks/usePolledRecord.js', import.meta.url))).default;
const INTERVAL = 2000;

function start(t, simulationId = 7) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const log = createRequestLog();
  const view = (id) => () => usePolledRecord(log.request, id, INTERVAL);
  const hook = runHooks(view(simulationId));
  t.after(() => hook.unmount());
  const wait = async (ms) => {
    t.mock.timers.tick(ms);
    await settle();
  };
  return { calls: log.calls, hook, wait, open: (id) => hook.render(view(id)) };
}

test('odgovor sporiji od intervala se prikaže, a zahtjevi se ne gomilaju', async (t) => {
  const { calls, hook, wait } = start(t);
  for (let round = 1; round <= 3; round += 1) {
    await wait(INTERVAL * 2.5);
    assert.equal(calls.length, round, 'dok zahtjev traje ne kreće drugi');
    calls[round - 1].resolve({ round });
    await settle();
    assert.deepEqual(hook.result.data, { round });
    await wait(INTERVAL - 1);
    assert.equal(calls.length, round);
    await wait(1);
  }
  assert.equal(calls.length, 4);
});

test('spora greška se vidi, ponavlja se na zahtjev i nestaje poslije uspjeha', async (t) => {
  const { calls, hook, wait } = start(t);
  await wait(INTERVAL * 3);
  calls[0].reject(new TypeError('Failed to fetch'));
  await settle();
  assert.match(hook.result.error, /Nema veze/);
  assert.equal(hook.result.data, null);
  const retried = hook.result.retry();
  assert.equal(hook.result.isRetrying, true);
  assert.equal(calls.length, 2, 'ponavljanje kreće odmah');
  await wait(INTERVAL * 2);
  assert.equal(calls.length, 2);
  calls[1].resolve({ ok: true });
  await retried;
  assert.deepEqual([hook.result.data, hook.result.error, hook.result.isRetrying], [{ ok: true }, '', false]);
  await wait(INTERVAL);
  calls[2].reject(new Error('Server je zauzet.'));
  await settle();
  assert.deepEqual([hook.result.data, hook.result.error], [{ ok: true }, 'Server je zauzet.'], 'greška čuva posljednje stanje');
});

test('zahtjev bez odgovora ističe, javlja grešku i sam se ponavlja', async (t) => {
  const { calls, hook, wait } = start(t);
  await wait(14999);
  assert.equal(hook.result.error, '');
  await wait(1);
  assert.match(hook.result.error, /ne odgovara/);
  assert.equal(calls[0].signal.aborted, true);
  await wait(INTERVAL);
  assert.equal(calls.length, 2);
  calls[0].resolve({ stale: true });
  await settle();
  assert.equal(hook.result.data, null, 'odgovor poslije isteka se ne računa');
  calls[1].resolve({ ok: true });
  await settle();
  assert.deepEqual([hook.result.data, hook.result.error], [{ ok: true }, '']);
});

test('ponavljanje dok je zahtjev u letu ga zamjenjuje', async (t) => {
  const { calls, hook, wait } = start(t);
  calls[0].reject(new Error('x'));
  await settle();
  await wait(INTERVAL);
  const retried = hook.result.retry();
  assert.deepEqual([calls.length, calls[1].signal.aborted, calls[2].signal.aborted], [3, true, false]);
  calls[2].resolve({ fresh: true });
  await retried;
  calls[1].resolve({ stale: true });
  await settle();
  assert.deepEqual(hook.result.data, { fresh: true });
  await wait(INTERVAL);
  assert.equal(calls.length, 4, 'ostaje samo jedan krug osvježavanja');
});

test('promjena partije: stari podatak se ne vidi, a stari odgovor ne prepisuje novu partiju', async (t) => {
  const { calls, hook, wait, open } = start(t, 7);
  calls[0].resolve({ party: 7 });
  await settle();
  await wait(INTERVAL);
  open(8);
  assert.equal(hook.result.data, null);
  assert.deepEqual([calls[1].key, calls[1].signal.aborted, calls[2].key], [7, true, 8]);
  calls[1].resolve({ party: 'stara' });
  await settle();
  assert.equal(hook.result.data, null);
  calls[2].resolve({ party: 8 });
  await settle();
  assert.deepEqual(hook.result.data, { party: 8 });
  await wait(INTERVAL);
  assert.deepEqual(calls.map((call) => call.key), [7, 7, 8, 8]);
});

test('zatvoren ekran prekida zahtjev i ne šalje nove', async (t) => {
  const { calls, hook, wait } = start(t);
  hook.unmount();
  assert.equal(calls[0].signal.aborted, true);
  await wait(INTERVAL * 5);
  assert.equal(calls.length, 1);
});
