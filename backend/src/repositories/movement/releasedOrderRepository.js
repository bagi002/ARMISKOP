import { run } from '../../config/database.js';

// Jedinica pustena iz bitke (Issue #409, REQ-SW-903): zastarjeli nalog generala se brise da kretanje
// u istom potezu ne nastavi stari put prije nego sto general dodje na red. Brise se samo nalog generala
// ili nalog bez autora (legacy); prinudni nalozi (povlacenje) i nalozi igraca/GM-a ostaju.
const STALE_ORDER_SQL = `map_order IS NOT NULL
  AND COALESCE(json_extract(map_order, '$.forced'), 0) = 0
  AND COALESCE(json_extract(map_order, '$.issuedBy'), 'general') = 'general'`;

async function clearReleasedOrders(engagementWhere, params) {
  await run(
    `UPDATE simulation_army_groups SET map_order = NULL, move_progress = 0
     WHERE id IN (SELECT group_id FROM simulation_battle_engagements
                  WHERE group_id IS NOT NULL AND status = 'released' AND ${engagementWhere}
                    AND COALESCE(release_reason, '') NOT IN ('voluntary_withdrawal', 'converted_to_holding'))
       AND ${STALE_ORDER_SQL};`,
    params
  );
}

// Svi ucesnici bitke pusteni u ovom potezu (kraj bitke, bitka susreta).
async function clearReleasedBattleOrders(battleId, turnNumber) {
  await clearReleasedOrders('battle_id = ? AND released_turn_number = ?', [battleId, turnNumber]);
}

// Ucesnici rata koji izlaze (mir, povlacenje trece drzave).
async function clearReleasedParticipantOrders(participantIds, turnNumber) {
  if (!participantIds.length) return;
  const placeholders = participantIds.map(() => '?').join(', ');
  await clearReleasedOrders(`participant_id IN (${placeholders}) AND released_turn_number = ?`, [...participantIds, turnNumber]);
}

export { clearReleasedBattleOrders, clearReleasedParticipantOrders };
