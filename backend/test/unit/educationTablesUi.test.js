import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENGINEER_TABLE_COLUMNS,
  UNIVERSITY_TABLE_COLUMNS,
  buildEngineerTiles,
  buildUniversityTiles,
  resolveUniversityInitialSort
} from '../../../frontend/src/utils/educationTablesUi.js';
import { sortRows } from '../../../frontend/src/utils/uiKit.js';

// Trziste, kompanije i obrazovanje u stilu igre (REQ-SW-589).

test('inzenjeri: nivo se sortira po nivou pa XP-u, posao po fabrici ili funkciji, perk se ne sortira', () => {
  const engineers = [
    { id: 1, level: 2, xpIntoLevel: 10, factoryName: 'Beta' },
    { id: 2, level: 2, xpIntoLevel: 90, governmentPostLabel: 'Ministar' },
    { id: 3, level: 3, xpIntoLevel: 0, factoryName: 'Alfa' }
  ];
  assert.deepEqual(sortRows(engineers, ENGINEER_TABLE_COLUMNS, { key: 'level', direction: 'desc' }).map((row) => row.id), [3, 2, 1]);
  assert.deepEqual(sortRows(engineers, ENGINEER_TABLE_COLUMNS, { key: 'workplace', direction: 'asc' }).map((row) => row.id), [3, 1, 2]);
  assert.equal(ENGINEER_TABLE_COLUMNS.find((column) => column.key === 'perk').sortable, undefined);
});

test('univerziteti: sortiranje iz URL-a postaje pocetno sortiranje tabele (tekst raste, brojevi opadaju)', () => {
  assert.deepEqual(resolveUniversityInitialSort('name'), { key: 'name', direction: 'asc' });
  assert.deepEqual(resolveUniversityInitialSort('graduates'), { key: 'expectedGraduates', direction: 'desc' });
  assert.deepEqual(resolveUniversityInitialSort('nepoznato'), { key: 'level', direction: 'desc' });
  const universities = [{ id: 1, level: 2, progressPercent: 90 }, { id: 2, level: 3, progressPercent: 5 }, { id: 3, level: 2, progressPercent: 10 }];
  assert.deepEqual(sortRows(universities, UNIVERSITY_TABLE_COLUMNS, resolveUniversityInitialSort('level')).map((row) => row.id), [2, 1, 3]);
});

test('plocice: univerziteti (zatvoreni crveno, odrzavanje crveno) i inzenjeri (nezaposleni crveno)', () => {
  const universities = Object.fromEntries(buildUniversityTiles({ count: 4, closedCount: 1, topLevel: 3, expectedGraduates: 0.5, activeGraduates: 7, upkeepPerTurn: 1000 })
    .map((tile) => [tile.key, tile]));
  assert.equal(universities.count.tone, 'red');
  assert.match(universities.count.hint, /1 zatvoreno/);
  assert.equal(universities.upkeep.tone, 'red');
  assert.match(universities.upkeep.value, /^−/);
  const engineers = Object.fromEntries(buildEngineerTiles({ total: 10, employed: 8, unemployed: 2, emigrants: 1, averageLevel: 2.25 }, { graduates: 3, retirements: 1, migrations: 0 })
    .map((tile) => [tile.key, tile]));
  assert.equal(engineers.employed.tone, 'red');
  assert.match(engineers.employed.hint, /2 traži posao/);
  assert.equal(engineers.flows.value, '+3');
  const empty = Object.fromEntries(buildEngineerTiles({ total: 0, employed: 0, unemployed: 0, emigrants: 0, averageLevel: 0 }, { graduates: 0, retirements: 0, migrations: 0 })
    .map((tile) => [tile.key, tile]));
  assert.equal(empty.employed.hint, 'još nema inženjera');
});
