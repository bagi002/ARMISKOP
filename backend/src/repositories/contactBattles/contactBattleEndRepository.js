import { all, run } from '../../config/database.js';
import { resolveContactBattleLoser, resolveStacksStrength } from '../../../../shared/movement/index.js';
import { listEngagedStacks } from '../simulationWarSharedRepository.js';
import { loadBattleRules } from './battleRulesRepository.js';
import { assignBattleRetreats } from './contactRetreatRepository.js';
import { clearReleasedBattleOrders } from '../movement/releasedOrderRepository.js';

// Kraj bitke susreta (REQ-SW-354, REQ-SW-356): bez promjene teritorije; porazena strana dobija prinudno
// povlacenje, pobjednik ostaje na mjestu i od sledeceg koraka nastavlja svoja naredjenja.
function resolveOutcome(loserRole) {
  if (loserRole === 'attacker') return 'defender_won';
  if (loserRole === 'defender') return 'attacker_won';
  return 'draw';
}

async function settleContactBattle(battleRow, { completionReason, simulation, loserRole = null }) {
  const battleId = Number(battleRow.id);
  const loserGroups = loserRole
    ? await all("SELECT group_id FROM simulation_battle_engagements WHERE battle_id = ? AND side = ? AND status = 'active' AND group_id IS NOT NULL;", [battleId, loserRole])
    : [];
  await run(
    `UPDATE simulation_battle_engagements SET status = 'released', released_turn_number = ?, release_reason = COALESCE(release_reason, ?)
     WHERE battle_id = ? AND status = 'active';`,
    [simulation.turnNumber, 'battle_completed', battleId]
  );
  // Zastarjeli nalog generala ne nastavlja put u istom potezu (Issue #409); porazeni zatim dobija prinudno povlacenje.
  await clearReleasedBattleOrders(battleId, simulation.turnNumber);
  await run(
    `UPDATE simulation_battles SET status = 'completed', completion_reason = ?, outcome = ?, loser_role = ?, territory_transfer = 0,
       allied_returns = '[]', end_turn_number = ?, end_year = ?, end_month = ?, version = version + 1 WHERE id = ?;`,
    [completionReason, resolveOutcome(loserRole), loserRole, simulation.turnNumber, simulation.currentYear, simulation.currentMonth, battleId]
  );
  const retreats = await assignBattleRetreats(Number(battleRow.simulation_id), {
    groupIds: loserGroups.map((row) => Number(row.group_id)),
    centerCell: battleRow.map_center_cell === null ? null : Number(battleRow.map_center_cell),
    battleId,
    forced: true
  });
  return { outcome: resolveOutcome(loserRole), transferredTerritory: 0, retreats };
}

async function resolveSideStrengths(battleId) {
  const stacks = await listEngagedStacks(battleId);
  return {
    attacker: resolveStacksStrength(stacks.filter((stack) => stack.side === 'attacker')),
    defender: resolveStacksStrength(stacks.filter((stack) => stack.side === 'defender'))
  };
}

// Posle runde: strana ispod praga snage gubi (pragovi po simulaciji).
async function resolveContactRoundEnd(battleId, simulation) {
  const [battleRow] = await all("SELECT * FROM simulation_battles WHERE id = ? AND status = 'active';", [battleId]);
  if (!battleRow) return null;
  const rules = await loadBattleRules(Number(battleRow.simulation_id));
  const strengths = await resolveSideStrengths(battleId);
  const loserRole = resolveContactBattleLoser({
    attacker: { strength: strengths.attacker, reference: Number(battleRow.ref_attacker_points) },
    defender: { strength: strengths.defender, reference: Number(battleRow.ref_defender_points) },
    rules
  });
  if (!loserRole) return null;
  return settleContactBattle(battleRow, { completionReason: `${loserRole}_broken`, simulation, loserRole });
}

export { resolveContactRoundEnd, resolveSideStrengths, settleContactBattle };
