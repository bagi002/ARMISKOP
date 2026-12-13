import assert from 'node:assert/strict';
import test from 'node:test';
import { all, removeTemporaryDatabase, run } from './warBattleTestHarness.js';

const { getReadCacheStats, withTurnReadCache } = await import('../src/config/turnReadCache.js');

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

test.after(removeTemporaryDatabase);
