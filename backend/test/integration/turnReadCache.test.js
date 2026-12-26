import assert from 'node:assert/strict';
import test from 'node:test';
import { all, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { getReadCacheStats, withTurnReadCache } = await import('../../src/config/turnReadCache.js');

// REQ-SW-742: kes citanja u potezu vraca isto sto bi vratila baza, i nikad stariji podatak od poslednjeg upisa.
test('ponovljeno citanje bez upisa je pogodak kesa, a upis ga uvijek ponistava', async () => {
  await run('CREATE TABLE IF NOT EXISTS read_cache_probe (id INTEGER PRIMARY KEY, value INTEGER NOT NULL);');
  await run('DELETE FROM read_cache_probe;');
  await run('INSERT INTO read_cache_probe (id, value) VALUES (1, 10), (2, 20);');
  const sql = 'SELECT id, value FROM read_cache_probe WHERE value >= ? ORDER BY id;';

  await withTurnReadCache(async () => {
    const before = getReadCacheStats();
    const first = await all(sql, [0]);
    const second = await all(sql, [0]);
    assert.deepEqual(second, first);
    assert.equal(getReadCacheStats().hits - before.hits, 1);

    // Izmjena vracenog reda ne smije procuriti u kes.
    second[0].value = 999;
    assert.deepEqual(await all(sql, [0]), first);

    await run('UPDATE read_cache_probe SET value = 11 WHERE id = 1;');
    assert.deepEqual(await all(sql, [0]), [{ id: 1, value: 11 }, { id: 2, value: 20 }]);
    // Drugi parametar je drugi kljuc.
    assert.deepEqual(await all(sql, [15]), [{ id: 2, value: 20 }]);
    // Vraceno unutar transakcije koja se ponistava.
    await run('BEGIN TRANSACTION;');
    await run('DELETE FROM read_cache_probe;');
    assert.deepEqual(await all(sql, [0]), []);
    await run('ROLLBACK;');
    assert.equal((await all(sql, [0])).length, 2);
  });
});

test('citanja koja zavise od sata ili nasumice se ne kesiraju, a van poteza kesa nema', async () => {
  await withTurnReadCache(async () => {
    const before = getReadCacheStats();
    await all("SELECT CURRENT_TIMESTAMP AS now_value, RANDOM() AS r;", []);
    await all("SELECT CURRENT_TIMESTAMP AS now_value, RANDOM() AS r;", []);
    assert.equal(getReadCacheStats().hits, before.hits);
  });
  const outside = getReadCacheStats();
  await all('SELECT 1 AS one;', []);
  await all('SELECT 1 AS one;', []);
  assert.deepEqual(getReadCacheStats(), outside);
});

// Review #68: kes pripada kontekstu jednog obracuna; paralelan poziv van njega ne cita iz kesa i ne puni ga.
test('poziv van konteksta obracuna ne koristi kes, a upis iz njega ga ipak ponistava', async () => {
  await run('CREATE TABLE IF NOT EXISTS read_cache_probe (id INTEGER PRIMARY KEY, value INTEGER NOT NULL);');
  await run('DELETE FROM read_cache_probe;');
  await run('INSERT INTO read_cache_probe (id, value) VALUES (1, 10);');
  const sql = 'SELECT id, value FROM read_cache_probe ORDER BY id;';
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let insideDone;
  const inside = withTurnReadCache(async () => {
    await all(sql, []);
    await gate;
    insideDone = await all(sql, []);
    return insideDone;
  });
  // Izvan konteksta: nije pogodak, ne puni kes obracuna.
  const before = getReadCacheStats();
  await all(sql, []);
  await all(sql, []);
  assert.deepEqual(getReadCacheStats(), before);
  // Upis iz drugog konteksta ponistava kes obracuna koji ceka.
  await run('UPDATE read_cache_probe SET value = 11 WHERE id = 1;');
  release();
  assert.deepEqual(await inside, [{ id: 1, value: 11 }]);
});

test('razdjelnici u tekstualnim parametrima ne prave isti kljuc za razlicite upite', async () => {
  await run('CREATE TABLE IF NOT EXISTS read_cache_text (id INTEGER PRIMARY KEY, a TEXT, b TEXT);');
  await run('DELETE FROM read_cache_text;');
  await run("INSERT INTO read_cache_text (id, a, b) VALUES (1, 'x', 'y'), (2, 'x' || char(0) || 'string:y', NULL), (3, '1', 'y'), (4, 'x', '1');");
  const sql = 'SELECT id FROM read_cache_text WHERE a = ? AND (b = ? OR (b IS NULL AND ? IS NULL)) ORDER BY id;';
  const pair = 'SELECT ?1 AS p, ?2 AS q;';
  await withTurnReadCache(async () => {
    // Stari kljuc je spajao tip i vrijednost razdjelnikom: ['x', 'y'] i ['x<NUL>string:y'] su dali isti kljuc.
    assert.deepEqual(await all(pair, ['x', 'y']), [{ p: 'x', q: 'y' }]);
    assert.deepEqual(await all(pair, ['x\u0000string:y']), [{ p: 'x\u0000string:y', q: null }]);
    assert.deepEqual(await all(sql, ['x', 'y', 'q']), [{ id: 1 }]);
    assert.deepEqual(await all(sql, [`x\u0000string:y`, 'z', null]), [{ id: 2 }]);
    assert.deepEqual(await all(sql, ['x', 'y', 'q']), [{ id: 1 }]);
    assert.deepEqual(await all('SELECT id FROM read_cache_text WHERE a = ? ORDER BY id;', [1]), [{ id: 3 }]);
    assert.deepEqual(await all('SELECT id FROM read_cache_text WHERE a = ? ORDER BY id;', ['1']), [{ id: 3 }]);
    assert.deepEqual(await all('SELECT id FROM read_cache_text WHERE b = ? ORDER BY id;', [1]), [{ id: 4 }]);
  });
});

test.after(removeTemporaryDatabase);
