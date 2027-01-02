import { isRightsDemandPulse } from '../../../../shared/confederation/index.js';
import { SEPARATIST_DESIRE_MIN } from '../../../../shared/confederation/memberStancePolicy.js';
import { all } from '../../config/database.js';
import { findLatestRightsDemand } from '../../repositories/confederation/rightsAnswerRepository.js';
import { loadPreparationArmy } from './secessionArmyService.js';

const EXTRAORDINARY_RELATION_MAX = -30;
const EXTRAORDINARY_INTERVAL_TURNS = 4;

async function loadRightsDemandAvailability(simulationId, memberId) {
  const [member] = await all(
    `SELECT m.confederation_state_id AS confederationId, k.name AS confederationName,
            p.name AS memberName, p.player_id AS playerId, m.contribution_percent AS contributionPercent,
            m.independence_desire AS independenceDesire, s.turn_number AS turnNumber,
            s.start_year AS startYear, s.current_year AS currentYear, s.current_month AS currentMonth,
            COALESCE(r.value, 0) AS relation
     FROM simulation_confederation_members m
     JOIN simulations s ON s.id = m.simulation_id
     JOIN simulation_states p ON p.id = m.member_state_id AND p.absorbed_into_state_id IS NULL
     JOIN simulation_states k ON k.id = m.confederation_state_id AND k.absorbed_into_state_id IS NULL
     LEFT JOIN simulation_relations r ON r.simulation_id = m.simulation_id
       AND r.state_a_id = MIN(p.id, k.id) AND r.state_b_id = MAX(p.id, k.id)
     WHERE m.simulation_id = ? AND m.member_state_id = ?;`,
    [simulationId, memberId]
  );
  if (!member) return { reason: 'Država nije članica konfederacije.' };

  const [draft] = await all(
    `SELECT id FROM simulation_pending_decisions
     WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_rights_propose' AND status = 'pending'
       AND json_extract(payload_json, '$.confederationId') = ? ORDER BY id DESC LIMIT 1;`,
    [simulationId, memberId, member.confederationId]
  );
  const previous = await findLatestRightsDemand(simulationId, member.confederationId, memberId);
  // Ishod prethodnog zahtjeva: poslije odbijanja AI republika ublazava paket (REQ-SW-851).
  const result = { member, draftId: draft?.id ?? null, previousStatus: previous?.status ?? null };
  if (previous?.status === 'pending') {
    return { ...result, pendingWindow: previous.payload.rightsWindow, reason: 'Konfederacija još odlučuje o prethodnom zahtjevu.' };
  }
  if (draft) return { ...result, reason: 'Predlog uslova je već otvoren.' };
  const elapsed = previous ? member.turnNumber - previous.createdTurn : Infinity;
  if (elapsed <= 0) return { ...result, reason: 'Zahtjev je već poslat u ovom potezu.' };
  if (isRightsDemandPulse(member)) return { ...result, window: 'regular' };

  const extraordinary = member.relation <= EXTRAORDINARY_RELATION_MAX && member.independenceDesire >= SEPARATIST_DESIRE_MIN;
  // Republika koja se priprema i kojoj limit smeta traži ga i van godišnjeg pulsa (REQ-SW-1809).
  if (!extraordinary && elapsed >= EXTRAORDINARY_INTERVAL_TURNS
    && (await loadPreparationArmy(simulationId, memberId))?.blocked) {
    return { ...result, window: 'limit' };
  }
  if (!extraordinary) {
    return { ...result, reason: 'Vanredni zahtjev traži odnos −30 ili lošiji i težnju ka nezavisnosti od najmanje 70%.' };
  }
  if (elapsed < EXTRAORDINARY_INTERVAL_TURNS) {
    return { ...result, reason: `Vanredni zahtjev je dostupan od poteza ${previous.createdTurn + EXTRAORDINARY_INTERVAL_TURNS}.` };
  }
  return { ...result, window: 'extraordinary' };
}

export { loadRightsDemandAvailability };
