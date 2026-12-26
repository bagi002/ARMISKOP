import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  buildWarScenario,
  createStandardBattle,
  removeTemporaryDatabase
} from '../helpers/warBattleTestHarness.js';

const { createSimulationMapRecord, getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const {
  buildBattleMapContext,
  computeBattlePlacementPreview,
  validateMapPlacement
} = await import('../../../frontend/src/utils/battleMapPlacementUi.js');

async function buildMappedScenario(colors = {}) {
  const scenario = await buildWarScenario({
    attackerStacks: [{ name: 'Tenk A', category: 'tanks', attack: 40, defense: 20, health: 40, quantity: 4 }],
    defenderStacks: [{ name: 'Tenk B', category: 'tanks', attack: 40, defense: 20, health: 40, quantity: 4 }],
    territories: 5000
  });
  await createSimulationMapRecord(scenario.simulationId, { seed: 'parity', anchors: {}, colors });
  return scenario;
}

test('pregled podrucja bitke u wizard-u odgovara celijama koje server upise', async () => {
  const scenario = await buildMappedScenario();
  const record = await getSimulationMapRecord(scenario.simulationId);
  const context = buildBattleMapContext(record);
  const request = {
    attackerStateId: scenario.attackerStateId,
    defenderStateId: scenario.defenderStateId,
    frontWidth: 2,
    targetTerritory: 600,
    backlineTerritory: 800
  };

  const missing = computeBattlePlacementPreview(context, { ...request, placement: null });
  assert.equal(missing.error, 'missing_anchor');
  assert.match(validateMapPlacement(missing), /Klikni/);

  const center = { x: context.domain.bounds.minX + context.domain.bounds.width / 2, y: context.domain.bounds.minY + context.domain.bounds.height / 2 };
  const preview = computeBattlePlacementPreview(context, { ...request, placement: center });
  assert.equal(preview.error, undefined);
  assert.ok(preview.target.every((local) => record.map.holders[local] === scenario.defenderStateId));
  assert.ok(preview.backline.every((local) => record.map.holders[local] === scenario.attackerStateId));

  await createStandardBattle(scenario, {
    targetTerritory: 600,
    backlineTerritory: 800,
    mapPlacement: { ...center, widthFactor: 2 }
  });
  const stored = (await getSimulationMapRecord(scenario.simulationId)).battles[0];
  const toCell = (local) => record.map.landCells[local];
  assert.deepEqual(stored.targetCells, preview.target.map(toCell));
  assert.deepEqual(stored.backlineCells, preview.backline.map(toCell));

  const afterBattle = buildBattleMapContext(await getSimulationMapRecord(scenario.simulationId));
  const second = computeBattlePlacementPreview(afterBattle, { ...request, placement: center });
  if (!second.error) {
    assert.ok(second.target.every((local) => !afterBattle.reserved.has(local)));
  }
});

test('napravi mapu za postojecu simulaciju cuva izabrane boje', async () => {
  const scenario = await buildMappedScenario({ placeholder: '#000000' });
  const rows = await all(
    'SELECT id, color FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 ORDER BY id;',
    [scenario.simulationId]
  );
  assert.ok(rows.every((row) => /^#[0-9a-f]{6}$/i.test(row.color ?? '')));

  const other = await buildWarScenario({
    attackerStacks: [{ name: 'Tenk A', category: 'tanks', attack: 4, defense: 2, health: 4, quantity: 1 }],
    defenderStacks: [{ name: 'Tenk B', category: 'tanks', attack: 4, defense: 2, health: 4, quantity: 1 }],
    territories: 3000
  });
  await createSimulationMapRecord(other.simulationId, {
    seed: 'boje',
    colors: { [other.attackerStateId]: '#aa0000', [other.defenderStateId]: '#00aa00' }
  });
  const record = await getSimulationMapRecord(other.simulationId);
  const byId = new Map(record.states.map((state) => [state.id, state]));
  assert.equal(byId.get(other.attackerStateId).color, '#aa0000');
  assert.equal(byId.get(other.defenderStateId).color, '#00aa00');
});

test.after(() => removeTemporaryDatabase());
