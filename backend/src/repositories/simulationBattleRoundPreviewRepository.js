import { all } from '../config/database.js';
import { buildRoundProposal } from '../combat/battleRoundProposalPolicy.js';
import { buildStrengthComparison } from '../combat/battleStrengthComparisonPolicy.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { battleCompletionReasonLabels } from '../models/battleModel.js';
import { computeBattleRound, listActiveBattleRows } from './simulationBattleRoundInput.js';
import { listWarsSuspendedForRound } from './simulationWarCeasefireRepository.js';

function labelSideCategories(sideProposal) {
  return {
    ...sideProposal,
    lossLines: sideProposal.lossLines.map((line) => ({
      ...line,
      categoryLabel: armyCategoryLabelByValue[line.category] ?? line.category
    }))
  };
}

// Snaga obe strane pred krug (ATK/DEF/HELTH i fondovi po domenu), iz istog snapshot-a kao predlog.
function buildProposalStrength({ battle, attackerStacks, defenderStacks, roundResult }) {
  return buildStrengthComparison({
    source: 'live',
    roundResult,
    points: { attacker: roundResult.attacker.combatPoints, defender: roundResult.defender.combatPoints },
    carriedDamage: battle.carriedDamage,
    battle,
    stacks: { attacker: attackerStacks, defender: defenderStacks }
  });
}

async function listWarNamesById(simulationId) {
  const rows = await all('SELECT id, name FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  return new Map(rows.map((row) => [Number(row.id), row.name]));
}

async function listPendingRoundBattleRows(simulationId, nextTurnNumber) {
  const [battleRows, suspendedWarIds] = await Promise.all([
    listActiveBattleRows(simulationId),
    listWarsSuspendedForRound(simulationId, nextTurnNumber)
  ]);

  return battleRows.filter((battleRow) => !suspendedWarIds.has(Number(battleRow.war_id)));
}

// Predlozi krugova svih bitaka koje ce se obraditi u sledecem potezu; nista se ne upisuje.
async function listNextTurnBattleProposals(simulationId, nextTurnNumber) {
  const battleRows = await listPendingRoundBattleRows(simulationId, nextTurnNumber);
  const warNamesById = await listWarNamesById(simulationId);
  const proposals = [];

  for (const battleRow of battleRows) {
    const computation = await computeBattleRound(battleRow);
    const proposal = buildRoundProposal(computation);

    proposals.push({
      ...proposal,
      strengthComparison: buildProposalStrength(computation),
      attacker: labelSideCategories(proposal.attacker),
      defender: labelSideCategories(proposal.defender),
      warId: Number(battleRow.war_id),
      warName: warNamesById.get(Number(battleRow.war_id)) ?? '',
      battleName: battleRow.name,
      battleVersion: Number(battleRow.version),
      roundNumber: Number(battleRow.rounds_played) + 1,
      attackerName: battleRow.attacker_state_name,
      defenderName: battleRow.defender_state_name,
      proposedCompletionReasonLabel: proposal.proposedCompletionReason
        ? battleCompletionReasonLabels[proposal.proposedCompletionReason] ?? proposal.proposedCompletionReason
        : null
    });
  }

  return proposals;
}

export { listNextTurnBattleProposals, listPendingRoundBattleRows };
