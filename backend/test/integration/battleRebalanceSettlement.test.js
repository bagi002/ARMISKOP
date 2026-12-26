import assert from 'node:assert/strict';
import test from 'node:test';
import { all, run, buildWarScenario, createStandardBattle, getBattleDetailRecord,
  removeTemporaryDatabase } from '../helpers/warBattleTestHarness.js';
import { executeSimulationNextTurnRecord, getNextTurnBattlePreviewRecord, toApproval } from '../helpers/battleRoundApprovalHelpers.js';

test.after(removeTemporaryDatabase);
for (const override of [false, true]) {
  test(`poraz u stvarnom potezu cuva uskladjen front, istoriju i poravnanje (GM=${override})`, async () => {
    const scenario = await buildWarScenario({
      attackerStacks: [{ name: 'Slab', category: 'tanks', attack: 1, defense: 1, health: 100, quantity: 1 }],
      defenderStacks: [{ name: 'Jak', category: 'tanks', attack: 1000, defense: 100, health: 100, quantity: 10 }]
    });
    await createStandardBattle(scenario);
    const [{ id }] = await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1');
    await run('UPDATE simulation_battles SET front_position=50 WHERE id=?', [id]);
    const preview = await getNextTurnBattlePreviewRecord(scenario.simulationId);
    const proposal = preview.battles[0];
    assert.equal(proposal.proposedCompletionReason, 'attacker_forces_destroyed');
    assert.equal(proposal.proposedFrontPositionAfter, 0);
    await executeSimulationNextTurnRecord(scenario.simulationId, {
      battleRounds: [toApproval(proposal, override ? { frontPositionAfter: 20 } : {})]
    });
    const detail = await getBattleDetailRecord(scenario.simulationId, scenario.warId, id);
    assert.equal(detail.battle.status, 'completed');
    assert.equal(detail.battle.frontPosition, override ? 20 : 0);
    assert.equal(detail.battle.territoryTransfer, override ? 20 : 0);
    assert.equal(detail.rounds[0].frontPositionAfter, detail.battle.frontPosition);
    assert.equal(detail.rounds[0].balance.rulesetVersion, 'battle-v6');
    assert.deepEqual(detail.rounds[0].balance.fortune, proposal.fortune, 'predlog i izvrsenje koriste istu srecu');
    assert.equal(proposal.fortune.seed, `battle-${id}-round-1`);
    assert.equal(Boolean(detail.rounds[0].balance.frontManuallyAdjusted), override);
  });
}
