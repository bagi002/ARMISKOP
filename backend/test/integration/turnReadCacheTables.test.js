import assert from 'node:assert/strict';
import test from 'node:test';
import { all, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { cachedTurnLoad, getReadCacheStats, withTurnReadCache } = await import('../../src/config/turnReadCache.js');
const { loadTurnReadSchema, parseWrite } = await import('../../src/config/turnReadCacheSchema.js');

await run('CREATE TABLE memo_parent (id INTEGER PRIMARY KEY, value INTEGER);');
await run('CREATE TABLE memo_child (id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES memo_parent(id) ON DELETE CASCADE);');
await run('CREATE TABLE memo_grandchild (id INTEGER PRIMARY KEY, child_id INTEGER REFERENCES memo_child(id) ON DELETE CASCADE);');
await run('CREATE TABLE memo_other (id INTEGER PRIMARY KEY, value INTEGER);');
await run('CREATE TABLE memo_log (id INTEGER PRIMARY KEY, value INTEGER);');
await run(`CREATE TRIGGER memo_other_log AFTER UPDATE ON memo_other
  BEGIN INSERT INTO memo_log (value) VALUES (NEW.value); END;`);

async function resetRows() {
  for (const table of ['memo_parent', 'memo_child', 'memo_grandchild', 'memo_other', 'memo_log']) await run(`DELETE FROM ${table};`);
  await run('INSERT INTO memo_parent VALUES (1, 10);');
  await run('INSERT INTO memo_child VALUES (1, 1);');
  await run('INSERT INTO memo_grandchild VALUES (1, 1);');
  await run('INSERT INTO memo_other VALUES (1, 5);');
}

// Sema se ucitava uporedo sa poslom; ovdje se ceka da bude spremna.
async function inTurn(work) {
  return withTurnReadCache(async () => {
    await new Promise((resolve) => { setTimeout(resolve, 60); });
    return work();
  });
}

async function hitsDuring(work) {
  const before = getReadCacheStats().hits;
  await work();
  return getReadCacheStats().hits - before;
}

// REQ-SW-791
test('upis u drugu tabelu ne brise citanje, a upis u istu ga brise', async () => {
  await resetRows();
  await inTurn(async () => {
    const read = () => all('SELECT value FROM memo_parent;');
    await read();
    await run('UPDATE memo_other SET value = 6;');
    assert.equal(await hitsDuring(read), 1);
    await run('UPDATE memo_parent SET value = 11;');
    assert.deepEqual(await read(), [{ value: 11 }]);
  });
});

test('kaskadno brisanje i triger ponistavaju i posredno pogodjene tabele', async () => {
  await resetRows();
  await inTurn(async () => {
    assert.equal((await all('SELECT id FROM memo_grandchild;')).length, 1);
    await run('DELETE FROM memo_parent WHERE id = 1;');
    assert.equal((await all('SELECT id FROM memo_grandchild;')).length, 0);
    assert.equal((await all('SELECT id FROM memo_log;')).length, 0);
    await run('UPDATE memo_other SET value = 7;');
    assert.equal((await all('SELECT id FROM memo_log;')).length, 1);
  });
});

test('ROLLBACK i promjena seme brisu cijeli kes', async () => {
  await resetRows();
  await inTurn(async () => {
    const read = () => all('SELECT value FROM memo_parent;');
    await run('BEGIN TRANSACTION;');
    await run('UPDATE memo_parent SET value = 99;');
    assert.deepEqual(await read(), [{ value: 99 }]);
    await run('ROLLBACK;');
    assert.deepEqual(await read(), [{ value: 10 }]);
    await run('CREATE TABLE IF NOT EXISTS memo_late (id INTEGER);');
    await run('INSERT INTO memo_late VALUES (1);');
    assert.equal((await all('SELECT id FROM memo_late;')).length, 1);
    await run('INSERT INTO memo_late VALUES (2);');
    assert.equal((await all('SELECT id FROM memo_late;')).length, 2);
  });
});

test('naredbe upisa se prepoznaju, a nepoznate znace brisanje svega', async () => {
  assert.deepEqual(parseWrite('INSERT INTO T (a) VALUES (1);'), { table: 't', deletes: false });
  assert.deepEqual(parseWrite('INSERT OR REPLACE INTO t VALUES (1);'), { table: 't', deletes: true });
  assert.deepEqual(parseWrite('REPLACE INTO t VALUES (1);'), { table: 't', deletes: true });
  assert.deepEqual(parseWrite('\n  UPDATE OR IGNORE "t" SET a = 1;'), { table: 't', deletes: false });
  assert.deepEqual(parseWrite('DELETE FROM t;'), { table: 't', deletes: true });
  assert.deepEqual(parseWrite('COMMIT;'), { none: true });
  for (const sql of ['ROLLBACK;', 'ROLLBACK TO x;', 'WITH x AS (SELECT 1) DELETE FROM t;', 'DROP TABLE t;', 'UPDATE main.t SET a = 1;']) {
    assert.deepEqual(parseWrite(sql), { all: true }, sql);
  }
  const schema = await loadTurnReadSchema((sql) => all(sql));
  assert.deepEqual(schema.affectedBy('memo_parent', false), ['memo_parent']);
  assert.deepEqual(schema.affectedBy('memo_parent', true).sort(), ['memo_child', 'memo_grandchild', 'memo_parent']);
  assert.equal(schema.affectedBy('nepoznata', false), null);
});

// REQ-SW-792
test('izvedeni rezultat se racuna ponovo tek poslije upisa u procitanu tabelu, i kroz ugnijezdene ucitavace', async () => {
  await resetRows();
  let inner = 0;
  let outer = 0;
  const loadInner = () => cachedTurnLoad('inner', async () => { inner += 1; return (await all('SELECT value FROM memo_parent;'))[0].value; });
  const loadOuter = () => cachedTurnLoad('outer', async () => { outer += 1; return { total: (await loadInner()) + (await all('SELECT value FROM memo_other;'))[0].value }; });
  await inTurn(async () => {
    await loadInner();
    assert.deepEqual(await loadOuter(), { total: 15 });
    assert.equal(await loadOuter(), await loadOuter());
    assert.deepEqual([inner, outer], [1, 1]);
    await run('UPDATE memo_other SET value = 6;');
    assert.deepEqual(await loadOuter(), { total: 16 });
    assert.deepEqual([inner, outer], [1, 2]);
    // Spoljni rezultat zavisi i od tabele koju je procitao samo unutrasnji, vec zapamcen ucitavac.
    await run('UPDATE memo_parent SET value = 20;');
    assert.deepEqual(await loadOuter(), { total: 26 });
    assert.deepEqual([inner, outer], [2, 3]);
  });
  await loadInner();
  await loadInner();
  assert.equal(inner, 4, 'van poteza se ucitava svaki put');
});

test('ucitavac koji upisuje, cita sat ili ga prekine upis se ne pamti', async () => {
  await resetRows();
  await inTurn(async () => {
    let count = 0;
    const writer = () => cachedTurnLoad('writer', async () => { count += 1; await run('UPDATE memo_other SET value = value + 1;'); });
    await writer();
    await writer();
    assert.equal(count, 2);
    const clock = () => cachedTurnLoad('clock', async () => { count += 1; return all('SELECT CURRENT_TIMESTAMP AS t;'); });
    await clock();
    await clock();
    assert.equal(count, 4);

    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const slow = () => cachedTurnLoad('slow', async () => { const [row] = await all('SELECT value FROM memo_parent;'); await gate; return row.value; });
    const stale = slow();
    await all('SELECT 1 AS one;');
    await new Promise((resolve) => { setTimeout(resolve, 10); });
    await run('UPDATE memo_parent SET value = 77;');
    release();
    assert.equal(await stale, 10);
    assert.equal(await slow(), 77);
  });
});

test('zajednicki rezultat se ne moze mijenjati', async () => {
  await inTurn(async () => {
    const shared = await cachedTurnLoad('shared', async () => new Map([[1, { list: [1], inner: new Set([1]) }]]));
    assert.throws(() => shared.set(2, {}), TypeError);
    assert.throws(() => shared.get(1).list.push(2), TypeError);
    assert.throws(() => shared.get(1).inner.add(2), TypeError);
    assert.throws(() => { shared.get(1).list = []; }, TypeError);
  });
});

test.after(removeTemporaryDatabase);
