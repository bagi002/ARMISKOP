import {
  all,
  buildWarScenario,
  createStandardBattle,
  strongTank,
  weakTank
} from './warBattleTestHarness.js';

const { executeSimulationNextTurnRecord, getNextTurnBattlePreviewRecord } = await import(
  '../../src/services/simulationNextTurnService.js'
);

function toApproval(proposal, overrides = {}) {
  return {
    battleId: proposal.battleId,
    snapshotToken: proposal.snapshotToken,
    frontPositionAfter: proposal.proposedFrontPositionAfter,
    attackerLosses: proposal.attacker.lossLines.map((line) => ({ stackId: line.stackId, lostQuantity: line.proposedLostQuantity })),
    defenderLosses: proposal.defender.lossLines.map((line) => ({ stackId: line.stackId, lostQuantity: line.proposedLostQuantity })),
    ...overrides
  };
}

async function readTurnNumber(simulationId) {
  return Number((await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]))[0].turn_number);
}

async function readStackQuantity(stackId) {
  const [row] = await all('SELECT quantity FROM simulation_army_weapon_stacks WHERE id = ?;', [stackId]);
  return row ? Number(row.quantity) : 0;
}

async function prepareBattle() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  const preview = await getNextTurnBattlePreviewRecord(scenario.simulationId);

  return { scenario, preview, proposal: preview.battles[0] };
}

export { executeSimulationNextTurnRecord, getNextTurnBattlePreviewRecord, prepareBattle, readStackQuantity, readTurnNumber, toApproval };
