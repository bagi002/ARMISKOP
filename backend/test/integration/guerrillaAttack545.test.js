import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHexGrid } from '../../../shared/map/index.js';
import {
  GUERRILLA_ATTACK_DENIED_MESSAGE, GUERRILLA_NOT_SPOTTED_MESSAGE, isGuerrillaSpottedBy, resolveGuerrillaAttackMode
} from '../../../shared/movement/index.js';
import { runMovementTurn } from '../../src/models/movementTurnModel.js';

// Napad na uočenu gerilsku jedinicu (Issue #545, REQ-SW-1170..1173).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-guerrilla-attack-')), 'attack.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { resolveOrderTarget } = await import('../../src/repositories/movement/orderTargetResolver.js');

await initializeDatabase();

// Traka 40 x 3: sve drži država 1 (jurisdikcija gerile); država 2 je treća država, 3 vlada u egzilu, 4 u ratu sa 3.
const grid = createHexGrid(40, 3);
const holderByCell = () => new Map(Array.from({ length: grid.size }, (_, cell) => [cell, 1]));
const relations = {
  enemies: { 3: [4], 4: [3] }, allies: {}, ownStates: { 1: [1], 2: [2], 3: [3], 4: [4] }, passage: {}, guerrillaHosts: { 3: [1] }
};

test('napada država u ratu sa vladom u egzilu (bitka) ili država jurisdikcije (okršaj), treća država ne', () => {
  assert.equal(resolveGuerrillaAttackMode(relations, 4, 3), 'battle');
  assert.equal(resolveGuerrillaAttackMode(relations, 1, 3), 'clash');
  assert.equal(resolveGuerrillaAttackMode(relations, 2, 3), null);
  assert.equal(resolveGuerrillaAttackMode({ ...relations, guerrillaHosts: {} }, 1, 3), null);
});

test('gerilu uočava jedinica strane napadača na istom ili susjednom polju ili bitka te strane', () => {
  const spot = (units, extra = {}) => isGuerrillaSpottedBy({
    grid, relations, attackerStateId: 1, guerrilla: { id: 9, cell: 10, ...extra }, units
  });
  assert.equal(spot([{ id: 1, stateId: 1, cell: 11 }]), true);
  assert.equal(spot([{ id: 1, stateId: 1, cell: 10 }]), true);
  assert.equal(spot([{ id: 1, stateId: 1, cell: 12 }]), false);
  assert.equal(spot([{ id: 2, stateId: 2, cell: 11 }]), false, 'jedinica druge države ne uočava za napadača');
  assert.equal(isGuerrillaSpottedBy({
    grid, relations, attackerStateId: 1, guerrilla: { id: 9, cell: 30, engagedBattleId: 5 }, units: [], alliedBattleIds: [5]
  }), true);
});

const attacker = (target, unitTarget) => ({
  id: 1, stateId: 1, unitType: 'infantry', cell: 0, progress: 0, engaged: false, canCapture: true,
  order: { type: 'attack', target, unitTarget, path: null, formationId: null }
});
const guerrillaUnit = (cell) => ({ id: 9, stateId: 3, unitType: 'infantry', cell, progress: 0, order: null, engaged: false, guerrilla: true });
const moveContext = () => ({
  grid, holderByCell: holderByCell(), relations, captureStateOf: (stateId) => stateId, cityCells: new Set(),
  cityCellsByState: new Map(), anchorCellByState: new Map()
});

test('jedinica prati gerilu samo dok je uočena, inače ide na zadnju poznatu ćeliju', () => {
  const lost = attacker({ groupId: 9, cell: 2, guerrilla: true, guerrillaFog: true }, 2);
  runMovementTurn([lost, guerrillaUnit(20)], moveContext());
  assert.equal(lost.order.unitTarget, 2);
  assert.equal(lost.cell, 2);
  const noTarget = attacker({ groupId: 9, cell: 2, guerrilla: true, guerrillaFog: true }, null);
  runMovementTurn([noTarget, guerrillaUnit(20)], moveContext());
  assert.equal(noTarget.order.unitTarget, 2, 'bez unitTarget cilj je ćelija iz naredbe, ne skrivena pozicija gerile');
  const spotted = attacker({ groupId: 9, cell: 1, guerrilla: true, guerrillaFog: true }, 5);
  runMovementTurn([spotted, guerrillaUnit(1)], moveContext());
  assert.equal(spotted.order.unitTarget, 1);
  const noFog = attacker({ groupId: 9, cell: 2, guerrilla: true, guerrillaFog: false }, 2);
  runMovementTurn([noFog, guerrillaUnit(20)], moveContext());
  assert.equal(noFog.order.unitTarget, 20, 'bez magle rata (GM) napad prati gerilu kao svaku jedinicu');
});

const rows = (guerrillaCell) => [
  { id: 1, group_type: 'unit', state_id: 1, map_cell: 0, is_guerrilla: 0 },
  { id: 2, group_type: 'unit', state_id: 4, map_cell: 0, is_guerrilla: 0 },
  { id: 9, group_type: 'unit', state_id: 3, map_cell: guerrillaCell, is_guerrilla: 1 }
];
const order = (simulationId, armyStateId, guerrillaCell) => resolveOrderTarget({
  simulationId, context: { grid, holderByCell: holderByCell() }, relations, armyStateId, type: 'attack',
  payload: { targetGroupId: 9 }, rows: rows(guerrillaCell), cities: [], isAllowed: () => true
});

test('naredba "Napadni": uočena gerila je meta, skrivena i treća država se odbijaju', async () => {
  const sp = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
  const clash = await order(sp.id, 1, 1);
  assert.deepEqual(clash.target, { groupId: 9, cell: 1, guerrilla: true, attackMode: 'clash', guerrillaFog: true });
  assert.equal((await order(sp.id, 4, 1)).target.attackMode, 'battle');
  await assert.rejects(() => order(sp.id, 1, 12), { message: GUERRILLA_NOT_SPOTTED_MESSAGE });
  await assert.rejects(() => order(sp.id, 2, 1), { message: GUERRILLA_ATTACK_DENIED_MESSAGE });

  const gm = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const far = await order(gm.id, 1, 12);
  assert.equal(far.target.guerrillaFog, false, 'GM nema maglu rata, pa vidi i napada svaku gerilu');
  await assert.rejects(() => order(gm.id, 2, 1), { message: GUERRILLA_ATTACK_DENIED_MESSAGE });
});
