import assert from 'node:assert/strict';
import test from 'node:test';
import { formatTemplateName, planArmyGroupNames, resolveLevelNoun } from '../../../shared/weapons/unitNamingPolicy.js';

test('avijacija i helikopteri: eskadrila, puk, divizija, armija (REQ-SW-513)', () => {
  assert.equal(formatTemplateName('11', 0, 'aviation'), '11. vazduhoplovna eskadrila');
  assert.equal(formatTemplateName('1', 1, 'aviation'), '1. vazduhoplovni puk');
  assert.equal(formatTemplateName('1', 1, 'helicopter'), '1. helikopterski puk');
  assert.equal(formatTemplateName('1', 1, 'air_mixed'), '1. mješoviti vazduhoplovni puk');
  assert.equal(resolveLevelNoun(0, 'aviation'), 'eskadrila');
});

test('vazduhoplovna divizija i armija ne navode rod (REQ-SW-1499, Issue #1123)', () => {
  for (const type of ['aviation', 'helicopter', 'air_mixed']) {
    assert.equal(formatTemplateName('2', 2, type), '2. vazduhoplovna divizija');
    assert.equal(formatTemplateName('3', 3, type), '3. vazduhoplovna armija');
  }
  assert.equal(formatTemplateName('1', 2, 'air_defense'), '1. divizija PVO');
});

test('kopnene jedinice i PVO zadrzavaju bataljon, brigadu, diviziju i armiju', () => {
  assert.equal(formatTemplateName('11', 0, 'armored'), '11. oklopni bataljon');
  assert.equal(formatTemplateName('1', 1, 'infantry'), '1. pjesadijska brigada');
  assert.equal(formatTemplateName('12', 0, 'air_defense'), '12. bataljon PVO');
  assert.equal(formatTemplateName('1', 2, 'mixed'), '1. mjesovita divizija');
  assert.equal(resolveLevelNoun(0), 'bataljon');
});

test('holding sa vecinom aviona je vazduhoplovni puk sa eskadrilama', () => {
  const plan = planArmyGroupNames([
    { id: 1, parentId: null, type: 'holding' },
    { id: 2, parentId: 1, type: 'unit', unitType: 'aviation', personnel: 300 },
    { id: 3, parentId: 1, type: 'unit', unitType: 'helicopter', personnel: 100 }
  ]);
  assert.equal(plan.get('1').templateName, '1. vazduhoplovni puk');
  assert.equal(plan.get('2').templateName, '11. vazduhoplovna eskadrila');
  assert.equal(plan.get('3').templateName, '12. helikopterska eskadrila');
});

test('postojeci automatski nazivi avijacije se preimenuju, rucni ostaju', async () => {
  const sqlite3 = (await import('sqlite3')).default;
  const { ensureArmyGroupFormationColumns } = await import('../../src/config/schemas/armyGroupFormationSchema.js');
  const db = new sqlite3.Database(':memory:');
  const run = (sql, params = []) => new Promise((resolve, reject) => db.run(sql, params, (error) => (error ? reject(error) : resolve())));
  const all = (sql, params = []) => new Promise((resolve, reject) => db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows))));
  await run(`CREATE TABLE simulation_army_groups (id INTEGER PRIMARY KEY, name TEXT, name_is_auto INTEGER,
    group_type TEXT, parent_group_id INTEGER, is_default INTEGER DEFAULT 0);`);
  await run(`INSERT INTO simulation_army_groups (id, name, name_is_auto) VALUES
    (1, '11. vazduhoplovni bataljon', 1), (2, '1. helikopterska brigada', 1),
    (3, '2. vazduhoplovni bataljon', 0), (4, '11. oklopni bataljon', 1),
    (5, '1. helikopterska divizija', 1), (6, '2. mješovita vazduhoplovna divizija', 1), (7, '3. vazduhoplovna divizija', 1),
    (8, '1. helikopterski korpus', 1), (9, '2. vazduhoplovni korpus', 1), (10, '3. mješoviti vazduhoplovni korpus', 1),
    (11, '4. helikopterska armija', 1), (12, '4. helikopterska divizija', 0);`);
  const columns = await all('PRAGMA table_info(simulation_army_groups);');
  await ensureArmyGroupFormationColumns(run, columns);
  await ensureArmyGroupFormationColumns(run, await all('PRAGMA table_info(simulation_army_groups);'));
  const names = (await all('SELECT name FROM simulation_army_groups ORDER BY id;')).map((row) => row.name);
  assert.deepEqual(names, ['11. vazduhoplovna eskadrila', '1. helikopterski puk', '2. vazduhoplovni bataljon', '11. oklopni bataljon',
    '1. vazduhoplovna divizija', '2. vazduhoplovna divizija', '3. vazduhoplovna divizija',
    '1. vazduhoplovna armija', '2. vazduhoplovna armija', '3. vazduhoplovna armija', '4. vazduhoplovna armija', '4. helikopterska divizija']);
});
