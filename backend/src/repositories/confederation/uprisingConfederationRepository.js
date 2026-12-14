import { UPRISING_LEGITIMACY_MONTHS } from '../../../../shared/confederation/uprisingSettlementPolicy.js';
import { all } from '../../config/database.js';

// Opstanak ustanka za posredovanje i prijem (REQ-SW-769); ista brojka kao legitimitet (REQ-SW-795).
const UPRISING_SURVIVAL_MONTHS = UPRISING_LEGITIMACY_MONTHS;

async function listConfederationUprisings(simulationId, { warId, stateId, confederationId, activeOnly = false } = {}) {
  const filters = ['u.simulation_id = ?'];
  const params = [simulationId];
  if (warId !== undefined) {
    filters.push('w.id = ?');
    params.push(warId);
  }
  if (stateId !== undefined) {
    filters.push('u.state_id = ?');
    params.push(stateId);
  }
  if (confederationId !== undefined) {
    filters.push('m.confederation_state_id = ?');
    params.push(confederationId);
  }
  if (activeOnly) filters.push("w.status = 'active'");

  return all(
    `SELECT w.id AS warId, w.status, w.start_turn_number AS warStartTurn, u.state_id AS rebelId, u.target_state_id AS targetId,
           k.id AS confederationId, k.name AS confederationName, k.player_id AS confederationPlayerId,
           MAX(0, (s.current_year - w.start_year) * 12 + s.current_month - w.start_month) AS elapsedMonths,
           (SELECT COUNT(*) FROM simulation_cities c
            WHERE c.simulation_id = u.simulation_id AND c.state_id = u.state_id
              AND c.id IN (SELECT value FROM json_each(u.city_ids))) AS heldCityCount,
           EXISTS (SELECT 1 FROM simulation_war_participants p WHERE p.war_id = w.id AND p.state_id = k.id) AS federationParticipated,
           EXISTS (SELECT 1 FROM simulation_war_participants r
             JOIN simulation_war_participants t ON t.war_id = r.war_id AND t.side <> r.side
             JOIN simulation_wars current ON current.id = r.war_id AND current.status = 'active'
             WHERE r.simulation_id = u.simulation_id AND r.state_id = u.state_id AND r.status = 'active'
               AND t.state_id = u.target_state_id AND t.status = 'active') AS stillOpposed
      FROM simulation_uprisings u
      JOIN simulations s ON s.id = u.simulation_id
      JOIN simulation_wars w ON w.id = u.war_id AND w.simulation_id = u.simulation_id
      JOIN simulation_states rebel ON rebel.id = u.state_id AND rebel.absorbed_into_state_id IS NULL
      JOIN simulation_confederation_members m ON m.simulation_id = u.simulation_id AND m.member_state_id = u.target_state_id
      JOIN simulation_states k ON k.id = m.confederation_state_id AND k.is_confederation = 1
        AND k.absorbed_into_state_id IS NULL
      WHERE ${filters.join(' AND ')} ORDER BY u.id DESC;`, params
  );
}

function uprisingSurvivalBlock(uprising) {
  if (!uprising.heldCityCount) return 'Ustanici više ne drže nijedan grad iz ustanka.';
  if (uprising.elapsedMonths < UPRISING_SURVIVAL_MONTHS) {
    return `Ustanici moraju opstati najmanje ${UPRISING_SURVIVAL_MONTHS} mjeseci igre.`;
  }
  return null;
}

async function uprisingAccessionBlock(simulationId, confederationId, stateId) {
  const uprisings = await listConfederationUprisings(simulationId, { stateId, confederationId });
  if (uprisings.some((uprising) => uprising.stillOpposed)) {
    return 'Prijem ustanika moguć je tek poslije mira sa napadnutom članicom.';
  }
  return uprisings.length ? uprisingSurvivalBlock(uprisings[0]) : null;
}

export { UPRISING_SURVIVAL_MONTHS, listConfederationUprisings, uprisingAccessionBlock, uprisingSurvivalBlock };
