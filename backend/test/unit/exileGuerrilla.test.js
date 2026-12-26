import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveExileJurisdictions, splitDiasporaTax } from '../../../shared/economy/index.js';
import { createCellAccess, listGuerrillaClashes, resolveGuerrillaClash } from '../../../shared/movement/index.js';
import { decideSponsorUprisingRequest, isExileArmyReady } from '../../../shared/government/index.js';
import { buildPersonnelPool } from '../../src/models/armyPersonnelSourcePolicy.js';

// REQ-SW-697..703: jurisdikcija vlade u egzilu, gerila, okrsaj i odluka o zahtjevu sponzora.
const nationalityByState = new Map([[1, 10], [2, 20], [3, 30], [9, 10]]);
const compositions = new Map([[100, new Map([[10, 500], [20, 100]])], [200, new Map([[10, 900]])]]);
const cities = [{ id: 100, stateId: 2 }, { id: 200, stateId: 3 }];
const jurisdictionOf = resolveExileJurisdictions({
  exileIds: new Set([1, 9]), nationalityByState, kinHosts: new Map([[9, 2]]), cities, compositions, regularIds: new Set([2, 3])
});

test('jurisdikcija: kin host ima prednost, inace drzava sa najvise nacionalnosti', () => {
  assert.equal(jurisdictionOf.get(9), 2);
  assert.equal(jurisdictionOf.get(1), 3);
});

test('porez dijaspore samo iz gradova drzave jurisdikcije', () => {
  const exiles = new Map([[10, [1, 9]]]);
  const inHost2 = splitDiasporaTax(1000, compositions.get(100), exiles, { cityStateId: 2, jurisdictionOf });
  assert.deepEqual(inHost2.shares.map((share) => share.stateId), [9]);
  const inHost3 = splitDiasporaTax(1000, compositions.get(200), exiles, { cityStateId: 3, jurisdictionOf });
  assert.deepEqual(inHost3.shares.map((share) => share.stateId), [1]);
  assert.equal(inHost3.diasporaTax, 200);
});

test('regrutacija vlade u egzilu samo iz gradova jurisdikcije', () => {
  const pool = buildPersonnelPool({
    cities: [{ id: 100, state_id: 2, population: 600 }, { id: 200, state_id: 3, population: 900 }],
    compositions, sourceStateIds: new Set([1]), nationalityId: 10, nationalityByState, map: null, jurisdictionStateId: 3
  });
  assert.deepEqual(pool.entries.map((entry) => entry.cityId), [200]);
});

test('gerila smije na celije drzave jurisdikcije', () => {
  const holderByCell = new Map([[1, 3], [2, 2]]);
  const isAllowed = createCellAccess(holderByCell, { enemies: {}, allies: {}, ownStates: {}, passage: {}, guerrillaHosts: { 1: [3] } }, 1);
  assert.equal(isAllowed(1), true);
  assert.equal(isAllowed(2), false);
});

test('okrsaj samo na istoj celiji i faktor zasjede', () => {
  const units = [
    { id: 1, stateId: 1, cell: 5, guerrilla: true },
    { id: 2, stateId: 3, cell: 5, canFight: true },
    { id: 3, stateId: 3, cell: 6, canFight: true }
  ];
  const clashes = listGuerrillaClashes({ units, jurisdictionOf });
  assert.equal(clashes.length, 1);
  assert.deepEqual(clashes[0].hostIds, [2]);
  assert.equal(listGuerrillaClashes({ units, jurisdictionOf, isAtWar: () => true }).length, 0);
  assert.equal(resolveGuerrillaClash({ hostStrength: 50, guerrillaStrength: 50 }).winner, 'guerrilla');
  assert.equal(resolveGuerrillaClash({ hostStrength: 100, guerrillaStrength: 50 }).winner, 'host');
});

test('vlada u egzilu odbija samo kada je ekstremno slaba i u losim odnosima', () => {
  assert.equal(decideSponsorUprisingRequest({ movementPoints: 5, targetPoints: 100, relation: -40 }).accepted, false);
  assert.equal(decideSponsorUprisingRequest({ movementPoints: 5, targetPoints: 100, relation: 0 }).accepted, true);
  assert.equal(decideSponsorUprisingRequest({ movementPoints: 50, targetPoints: 100, relation: -90 }).accepted, true);
  assert.equal(isExileArmyReady(0, { minOwnPoints: 1 }), false);
});
