import assert from 'node:assert/strict';
import test from 'node:test';
import { projectPeaceTerritory, resolvePeaceOpposition, setZoneShare, toggleZoneDecision } from '../../../frontend/src/utils/peaceTerritoryUi.js';
import { simulateClauseTransfers, summarizeTerritoryBalance } from '../../../frontend/src/utils/peaceTerritoryBalanceUi.js';
import { collectAgreementCells } from '../../../frontend/src/utils/peaceAgreementHistoryUi.js';
import { countUnassignedCells, paintZoneCells } from '../../../frontend/src/utils/peaceTerritoryMapUi.js';
import { normalizePeaceClausePayload } from '../../../frontend/src/utils/peaceAgreementUi.js';

const L = 30;
const K = 10;
const C = 20;
const war = {
  participants: [
    { id: 1, side: 'A', stateId: K, status: 'active' },
    { id: 2, side: 'B', stateId: C, status: 'active' },
    { id: 3, side: 'A', stateId: L, status: 'active' }
  ]
};

function chainContext(holders, officials, battles = []) {
  const count = holders.length;
  const neighbors = new Array(count * 6).fill(-1);
  for (let local = 0; local < count; local += 1) {
    neighbors[local * 6] = local > 0 ? local - 1 : -1;
    neighbors[local * 6 + 1] = local < count - 1 ? local + 1 : -1;
  }
  const cells = holders.map((_, local) => 100 + local);
  return {
    map: { cellKm2: 100, landCells: cells },
    domain: { count, neighbors, cells, localByCell: new Map(cells.map((cell, local) => [cell, local])) },
    holders: [...holders],
    officials: [...officials],
    battles
  };
}

// 0-1: L; 2-3: C drzi zemlju L; 4-5: C; 6-7: K. Bitka K -> C napada celije 3, 2 (zemlja L).
const battle = { id: 7, name: 'Zora', frontPosition: 150, attackerStateId: K, defenderStateId: C, targetLocals: [3, 2], backlineLocals: [6] };
const context = chainContext([L, L, C, C, C, C, K, K], [L, L, L, L, C, C, K, K], [battle]);
const opposition = resolvePeaceOpposition({ war, confederationMembers: {}, exitingIds: [], willEndWar: true });

test('bitka koju sporazum zatvara prenosi celije na liniji fronta, a zemlja saveznika mu se vraca', () => {
  const projection = projectPeaceTerritory(context, { opposition, principle: 'uti_possidetis', decisions: [], settledBattleIds: [7] });

  assert.deepEqual(projection.battleGains[0].locals, [3, 2]);
  assert.deepEqual(projection.battleGains[0].allyReturns.map((entry) => entry.stateId), [L, L]);
  assert.deepEqual(projection.holders, [L, L, L, L, C, C, K, K]);
  const balance = summarizeTerritoryBalance({ projection, clauseMoves: [], cellKm2: 100 });
  const of = (stateId) => balance.find((entry) => entry.stateId === stateId);
  assert.deepEqual([of(C).net, of(K).net, of(L).net], [-150, -50, 200]);
});

test('bitka koja nastavlja ostaje rezervisana i ne menja procenu', () => {
  const projection = projectPeaceTerritory(context, { opposition, principle: 'status_quo_ante', decisions: [], settledBattleIds: [] });
  assert.equal(projection.battleGains.length, 0);
  assert.deepEqual(projection.results.map((zone) => zone.settledLocals), [[]]);
  assert.equal(projection.reserved.has(3), true);
});

test('udeo zone se postavlja, menja klikom i vraca na princip', () => {
  const projection = projectPeaceTerritory(context, { opposition, principle: 'uti_possidetis', decisions: [], settledBattleIds: [] });
  const zone = { ...projection.results[0], returnShare: 0 };
  const decisions = setZoneShare([], zone, 0.5);
  assert.deepEqual(decisions, [{ holderStateId: C, officialStateId: L, returnShare: 0.5 }]);
  assert.deepEqual(toggleZoneDecision(decisions, zone), [{ holderStateId: C, officialStateId: L, returnShare: 1 }]);
  assert.deepEqual(setZoneShare(decisions, zone, null), []);
});

test('korekcija duz granice bira round(km2 / celija) celija kao server', () => {
  const participants = [{ id: 1, participantType: 'state', stateId: K }, { id: 2, participantType: 'state', stateId: C }];
  const result = simulateClauseTransfers({
    context, holders: context.holders, officials: context.officials, participants,
    clauses: [{ type: 'territory_transfer', fromParticipantId: 2, toParticipantId: 1, amountKm2: 240 }]
  });
  assert.deepEqual(result.moves[0].locals, [5, 4]);
  assert.equal(result.moves[0].km2, 240);
});

test('korekcija izborom celija salje celije umesto km2, a istorija skuplja celije sporazuma', () => {
  const payload = normalizePeaceClausePayload({
    type: 'territory_transfer', fromParticipantId: '2', toParticipantId: '1', fromTerritorialStateId: '', toTerritorialStateId: '',
    amountKm2: '', selectionMode: 'cells', mapAnchor: null, mapLocals: [4, 7]
  }, { toCells: (locals) => locals.map((local) => local + 100) });
  assert.deepEqual(payload.mapCells, [104, 107]);
  assert.equal('amountKm2' in payload, false);

  const cells = collectAgreementCells({
    zoneSettlements: [{ kind: 'occupation', decision: 'return', mapCells: [1] }, { kind: 'ally_return', decision: 'return', mapCells: [5] },
      { kind: 'occupation', decision: 'annex', mapCells: [2] }],
    clauses: [{ territoryMovements: [{ mapCells: [3, 4] }] }]
  });
  assert.deepEqual(cells, { ally: [5], annex: [2], demilitarized: [], return: [1], transfer: [3, 4] });
});

test('cetka na mapi prebacuje celije zone izmedju vracanja, zadrzavanja i nerasporedjenog', () => {
  const brushContext = { ...context, domain: { ...context.domain, x: [0, 1, 2, 3, 4, 5, 6, 7], y: new Array(8).fill(0) } };
  const projection = projectPeaceTerritory(brushContext, { opposition, principle: 'manual', decisions: [], settledBattleIds: [] });
  assert.equal(countUnassignedCells(projection.results), 0);

  const free = { ...brushContext, battles: [] };
  const pending = projectPeaceTerritory(free, { opposition, principle: 'manual', decisions: [], settledBattleIds: [] });
  assert.equal(countUnassignedCells(pending.results), 2);
  const decisions = paintZoneCells({ context: free, decisions: [], zones: pending.results, point: { x: 2, y: 0 }, radius: 0, mode: 'return' });
  assert.deepEqual(decisions, [{ holderStateId: C, officialStateId: L, returnCells: [102], keepCells: [] }]);
  const after = projectPeaceTerritory(free, { opposition, principle: 'manual', decisions, settledBattleIds: [] });
  assert.deepEqual([after.results[0].returnLocals, after.results[0].unassignedLocals], [[2], [3]]);
  assert.equal(after.holders[2], L);
});
