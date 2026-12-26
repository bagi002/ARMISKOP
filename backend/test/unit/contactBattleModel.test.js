import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/index.js';
import {
  DEFAULT_BATTLE_RULES, buildContactBattleName, normalizeBattleRules, resolveCityFalls, resolveContactBattleLoser, resolveRetreatPlan
} from '../../../shared/movement/index.js';
import { runMovementTurn } from '../../src/models/movementTurnModel.js';

// Traka 40 x 3 celije: lijeva polovina drzava 1, desna drzava 2 (celija ~10,7 km).
const grid = createHexGrid(40, 3);
const holders = () => new Map(Array.from({ length: grid.size }, (_, cell) => [cell, cell % 40 < 20 ? 1 : 2]));
const war = { enemies: { 1: [2], 2: [1] }, allies: {}, ownStates: { 1: [1], 2: [2] } };
const wars = [{ warId: 7, A: new Set([1]), B: new Set([2]) }];
const context = (holderByCell = holders(), extra = {}) => ({
  grid, holderByCell, relations: war, captureStateOf: (stateId) => stateId, cityCells: new Set(), cityCellsByState: new Map(),
  anchorCellByState: new Map([[1, 40], [2, 79]]), wars, ...extra
});
const unit = (id, stateId, cell, order = null, extra = {}) => ({
  id, stateId, unitType: 'infantry', cell, progress: 0, order, engaged: false, canCapture: true, canFight: true, ...extra
});
const move = (target) => ({ type: 'move', unitTarget: target, path: null, formationId: null, target: { cell: target } });

test('susret: jedinice drzava u ratu na 30 km stvaraju bitku i staju; branilac drzi centar', () => {
  const units = [unit(1, 1, 58, move(70)), unit(2, 2, 65, null), unit(3, 2, 75, null), unit(4, 2, 39, null)];
  const { created } = runMovementTurn(units, context());
  assert.equal(created.length, 1);
  const [battle] = created;
  assert.equal(battle.warId, 7);
  assert.deepEqual(battle.units.map((entry) => entry.unitId).sort(), [1, 2]);
  assert.equal(battle.attackerSide, battle.defenderStates === wars[0].A ? 'B' : 'A');
  assert.ok(units[0].engaged && units[1].engaged && !units[3].engaged);
  assert.ok(units[0].cell < 65, 'napadac stoji kod bitke');
});

test('avijacija u dometu baze automatski ulazi u bitku susreta (REQ-SW-538)', () => {
  const air = unit(9, 2, 70, null, {
    unitType: 'fighter', canCapture: false, canFight: false, canJoinBattle: true, isAir: true
  });
  const units = [unit(1, 1, 58, move(70)), unit(2, 2, 65, null), air];
  const { created } = runMovementTurn(units, context());
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].units.map((entry) => entry.unitId).sort(), [1, 2, 9]);
  assert.ok(air.engaged);
});

test('povlacenje ne pokrece bitku i ne zauzima teritoriju', () => {
  const holderByCell = holders();
  const units = [unit(1, 1, 58, { ...move(70), type: 'retreat' }), unit(2, 2, 66, null)];
  const { created, changes } = runMovementTurn(units, context(holderByCell));
  assert.equal(created.length, 0);
  assert.equal(changes.length, 0);
});

test('grad pada kada je neprijatelj u radijusu, a branilaca nema', () => {
  const holderByCell = holders();
  const city = 63;
  const attacker = { id: 1, stateId: 1, cell: 62, canCapture: true, retreating: false };
  const base = { grid, holderByCell, cityCells: [city], relations: war, captureStateOf: (id) => id, rules: DEFAULT_BATTLE_RULES };
  assert.deepEqual(resolveCityFalls({ ...base, units: [attacker] }), [{ cell: city, from: 2, to: 1, city: true }]);
  const defender = { id: 2, stateId: 2, cell: 64, canCapture: true, canFight: true, retreating: false };
  assert.deepEqual(resolveCityFalls({ ...base, units: [attacker, defender] }), []);
  const aviation = { id: 3, stateId: 2, cell: 63, canCapture: false, canFight: false, retreating: false };
  assert.equal(resolveCityFalls({ ...base, units: [attacker, aviation] }).length, 1, 'avijacija ne brani grad');
  assert.deepEqual(resolveCityFalls({ ...base, units: [{ ...attacker, cell: 60 }] }), [], 'van radijusa grada');
});

test('prinudno povlacenje: svoja teritorija bar 50 km od centra, proboj iz okruzenja, bez teritorije nista', () => {
  const holderByCell = holders();
  const friendly = new Set([1]);
  const plan = resolveRetreatPlan({ grid, holderByCell, friendlyStates: friendly, startCell: 59, centerCell: 61, minKm: 50 });
  assert.equal(plan.breakout, false);
  assert.ok(plan.cell % 40 <= 16);
  assert.ok(plan.path.every((cell) => holderByCell.get(cell) === 1));

  const encircled = resolveRetreatPlan({ grid, holderByCell, friendlyStates: friendly, startCell: 70, centerCell: 72, minKm: 50 });
  assert.equal(encircled.breakout, true);
  assert.equal(holderByCell.get(encircled.cell), 1);

  assert.equal(resolveRetreatPlan({ grid, holderByCell, friendlyStates: new Set([9]), startCell: 70, centerCell: 72, minKm: 50 }), null);
});

test('kraj bitke po pragovima, ime sa rimskim brojem i pravila po simulaciji', () => {
  const rules = DEFAULT_BATTLE_RULES;
  const side = (strength, reference) => ({ strength, reference });
  assert.equal(resolveContactBattleLoser({ attacker: side(40, 100), defender: side(90, 100), rules }), 'attacker');
  assert.equal(resolveContactBattleLoser({ attacker: side(50, 100), defender: side(26, 100), rules }), null);
  assert.equal(resolveContactBattleLoser({ attacker: side(50, 100), defender: side(25, 100), rules }), 'defender');
  assert.equal(resolveContactBattleLoser({ attacker: side(30, 100), defender: side(10, 100), rules }), 'defender');
  assert.equal(buildContactBattleName('Lipica', []), 'Bitka kod Lipica');
  assert.equal(buildContactBattleName('Lipica', ['Bitka kod Lipica', 'Bitka kod Lipica II']), 'Bitka kod Lipica III');
  assert.deepEqual(normalizeBattleRules('{"contactKm": 500, "retreatKm": 70}').contactKm, 100);
  assert.equal(normalizeBattleRules({ retreatKm: 70 }).retreatKm, 70);
  assert.equal(normalizeBattleRules(null).attackerBreakRatio, 0.4);
});
