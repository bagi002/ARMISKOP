import { all } from '../config/database.js';
import { resolveStacksStrength } from '../../../shared/movement/index.js';
import { loadBattleRules } from './contactBattles/battleRulesRepository.js';
import { normalizeBattleRow, normalizeCasualtyRow, normalizeEngagementRow, normalizeRoundRow } from '../models/battleModel.js';
import { normalizeWarRow } from '../models/warModel.js';
import { buildSideForces } from './simulationBattleSideForcesModel.js';
import { buildStrengthComparison } from '../combat/battleStrengthComparisonPolicy.js';
import { resolveRoundCombatPoints } from '../combat/combatPointsPolicy.js';
import {
  findBattleRow,
  findSimulationTimeline,
  findWarRow,
  listBattleEngagementRows,
  listEngagedStacks,
  listWarParticipantRows
} from './simulationWarSharedRepository.js';

async function listBattleRoundRows(battleId) {
  return all('SELECT * FROM simulation_battle_rounds WHERE battle_id = ? ORDER BY round_number ASC;', [battleId]);
}

async function listBattleCasualtyRows(battleId) {
  return all('SELECT * FROM simulation_battle_casualties WHERE battle_id = ? ORDER BY id ASC;', [battleId]);
}

async function listEngagementStackSnapshots(battleId) {
  return all(
    `
      SELECT engagement_id, stack_id, name, category, attack, defense, health, initial_quantity
      FROM simulation_battle_engagement_stacks
      WHERE battle_id = ?
      ORDER BY id ASC;
    `,
    [battleId]
  );
}

function indexSnapshotsByEngagementId(snapshotRows) {
  const snapshotsByEngagementId = new Map();

  for (const snapshotRow of snapshotRows) {
    const engagementId = Number(snapshotRow.engagement_id);

    if (!snapshotsByEngagementId.has(engagementId)) {
      snapshotsByEngagementId.set(engagementId, []);
    }

    snapshotsByEngagementId.get(engagementId).push(snapshotRow);
  }

  return snapshotsByEngagementId;
}

// Aktivna bitka poredi zive snage pred sledeci krug; zavrsena prikazuje odnos iz poslednjeg kruga.
function resolveStrengthComparison(battleRow, attackerStacks, defenderStacks, rounds) {
  if (battleRow.status === 'active') {
    return buildStrengthComparison({
      source: 'live',
      points: resolveRoundCombatPoints(attackerStacks, defenderStacks, { frontPosition: Number(battleRow.front_position) }),
      carriedDamage: {
        attacker: { air: battleRow.attacker_air_carry, ground: battleRow.attacker_ground_carry },
        defender: { air: battleRow.defender_air_carry, ground: battleRow.defender_ground_carry }
      },
      battle: { targetTerritory: Number(battleRow.target_territory), backlineTerritory: Number(battleRow.backline_territory), frontPosition: Number(battleRow.front_position) },
      stacks: { attacker: attackerStacks, defender: defenderStacks }
    });
  }

  const lastRound = rounds[rounds.length - 1];

  return lastRound ? buildStrengthComparison({ source: 'last_round', points: lastRound }) : null;
}

async function findSimulationBattleDetail(simulationId, warId, battleId) {
  const simulation = await findSimulationTimeline(simulationId);

  if (!simulation) {
    return null;
  }

  const [warRow, battleRow] = await Promise.all([findWarRow(simulationId, warId), findBattleRow(simulationId, battleId)]);

  if (!warRow || !battleRow || Number(battleRow.war_id) !== Number(warId)) {
    return null;
  }

  const [participantRows, engagementRows, liveStacks, roundRows, casualtyRows, snapshotRows] = await Promise.all([
    listWarParticipantRows(warId),
    listBattleEngagementRows(battleId),
    listEngagedStacks(battleId),
    listBattleRoundRows(battleId),
    listBattleCasualtyRows(battleId),
    listEngagementStackSnapshots(battleId)
  ]);

  const snapshotsByEngagementId = indexSnapshotsByEngagementId(snapshotRows);
  const engagements = engagementRows.map(normalizeEngagementRow);
  const casualties = casualtyRows.map(normalizeCasualtyRow);
  const attackerStacks = liveStacks.filter((stack) => stack.side === 'attacker');
  const defenderStacks = liveStacks.filter((stack) => stack.side === 'defender');
  const sideContext = { frontPosition: Number(battleRow.front_position), engagements, liveStacks, snapshotsByEngagementId, casualties };
  const rounds = roundRows.map(normalizeRoundRow);

  return {
    simulation,
    war: normalizeWarRow(warRow, participantRows, simulation.turnNumber),
    battle: {
      ...normalizeBattleRow(battleRow),
      unContingentSide: engagements.find((engagement) => engagement.isUnContingent)?.side ?? null
    },
    attacker: buildSideForces({ ...sideContext, sideKey: 'attacker', opponentStacks: defenderStacks }),
    defender: buildSideForces({ ...sideContext, sideKey: 'defender', opponentStacks: attackerStacks }),
    strengthComparison: resolveStrengthComparison(battleRow, attackerStacks, defenderStacks, rounds),
    rounds,
    casualties,
    contact: battleRow.origin === 'contact' ? await buildContactSummary(battleRow, attackerStacks, defenderStacks) : null
  };
}

// Bitka susreta (REQ-SW-354): trenutna i referentna snaga strana i pragovi poraza.
async function buildContactSummary(battleRow, attackerStacks, defenderStacks) {
  const rules = await loadBattleRules(Number(battleRow.simulation_id));
  return {
    centerCell: battleRow.map_center_cell === null ? null : Number(battleRow.map_center_cell),
    radiusKm: rules.battleRadiusKm,
    attacker: { strength: resolveStacksStrength(attackerStacks), reference: Number(battleRow.ref_attacker_points), breakRatio: rules.attackerBreakRatio },
    defender: { strength: resolveStacksStrength(defenderStacks), reference: Number(battleRow.ref_defender_points), breakRatio: rules.defenderBreakRatio }
  };
}

export { findSimulationBattleDetail };
