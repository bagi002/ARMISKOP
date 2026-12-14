import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWarHubTabs, describeLastRound, describeWarPeace, markMyWars, orderWarBattles, resolveWarHubTab, scopeWars, summarizeWarHub
} from '../../frontend/src/utils/warHubUi.js';
import { filterAndSortWars } from '../../frontend/src/utils/simulationWarsUi.js';

// REQ-SW-610: ratni hub.
const WARS = [
  { id: 1, name: 'Alfa', status: 'active', openNegotiationCount: 1, peaceAwaitingPlayerIds: [7], participants: [{ stateId: 10 }, { stateId: 20 }], activeBattleCount: 2, totalLostQuantity: 5, startTurnNumber: 3 },
  { id: 2, name: 'Beta', status: 'active', openNegotiationCount: 0, participants: [{ stateId: 30 }, { stateId: 40 }], activeBattleCount: 1, totalLostQuantity: 1, startTurnNumber: 2 },
  { id: 3, name: 'Gama', status: 'completed', participants: [{ stateId: 10 }, { stateId: 40 }], activeBattleCount: 0, totalLostQuantity: 9, startTurnNumber: 1 }
];

test('tabovi Aktivni / Mir u toku / Istorija i tab iz URL-a', () => {
  assert.deepEqual(buildWarHubTabs(WARS).map((tab) => [tab.key, tab.badge]), [['active', 2], ['peace', 1], ['completed', 1]]);
  assert.equal(resolveWarHubTab('peace'), 'peace');
  assert.equal(resolveWarHubTab('nesto'), 'active');
  const controls = { activeTab: 'peace', searchTerm: '', sortKey: 'start', sortDirection: 'desc' };
  assert.deepEqual(filterAndSortWars(WARS, controls).map((war) => war.id), [1]);
});

test('moji ratovi: samo ratovi mojih drzava, pokazatelji za taj skup', () => {
  const mine = scopeWars(WARS, { mineOnly: true, ownedStateIds: new Set([10]) });
  assert.deepEqual(mine.map((war) => war.id), [1, 3]);
  assert.equal(scopeWars(WARS, { mineOnly: false }).length, 3);
  assert.deepEqual(summarizeWarHub(mine), { activeWars: 1, peaceWars: 1, activeBattles: 2, totalLostQuantity: 14 });
});

// Issue #120: u listi svih ratova vide se i tudji ratovi, a moji nose oznaku.
test('svi ratovi: tudji ratovi ostaju u listi, moji su oznaceni', () => {
  const marked = markMyWars(scopeWars(WARS), new Set([10]));
  assert.deepEqual(marked.map((war) => [war.id, war.isMine]), [[1, true], [2, false], [3, true]]);
});

test('oznaka pregovora na kartici i status posljednje runde bitke', () => {
  assert.deepEqual(describeWarPeace(WARS[0], 7), { label: 'Pregovor o miru u toku', awaitingMe: true });
  assert.equal(describeWarPeace(WARS[0], 8).awaitingMe, false);
  assert.equal(describeWarPeace(WARS[1], 7), null);
  assert.equal(describeLastRound({ status: 'active', lastRound: null }), 'Prva runda jos nije odigrana');
  assert.equal(describeLastRound({ lastRound: { roundNumber: 3, frontShift: -20 } }), 'Runda 3: odbrana potiskuje 20 km2');
  assert.equal(describeLastRound({ lastRound: { roundNumber: 2, frontShift: 0 } }), 'Runda 2: front miruje');
  const ordered = orderWarBattles(
    [{ id: 1, attackerStateId: 30, defenderStateId: 40 }, { id: 2, attackerStateId: 10, defenderStateId: 40 }],
    [{ id: 3, attackerStateId: 30, defenderStateId: 40 }],
    new Set([10])
  );
  assert.deepEqual(ordered.map((battle) => [battle.id, battle.isMine]), [[2, true], [1, false], [3, false]]);
});
