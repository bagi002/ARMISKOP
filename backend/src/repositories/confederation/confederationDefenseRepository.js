import { all } from '../../config/database.js';
import { breakTreatiesOnWar } from '../diplomacy/diplomacyWarHooks.js';
import { findTurnNumber } from '../diplomacy/relationRepository.js';
import { ensureNoNonAggressionConflict } from '../simulationPeaceObligationRepository.js';
import { joinWarParticipants } from '../simulationWarParticipantRepository.js';

// Napad na clanicu uvodi konfederaciju u rat na strani mete (REQ-SW-735). Radi unutar transakcije objave rata.

// KF napadnutih clanica, bez onih koje su same u ovom ratu, ciji je napadac clanica ili koje vec ratuju protiv mete.
async function listDefendingConfederationIds(simulationId, attackerIds, defenderIds) {
  const marks = (values) => values.map(() => '?').join(', ');
  const rows = await all(
    `SELECT DISTINCT m.confederation_state_id AS id
       FROM simulation_confederation_members m
       INNER JOIN simulation_states c ON c.id = m.confederation_state_id
      WHERE m.simulation_id = ? AND c.is_un_entity = 0 AND c.absorbed_into_state_id IS NULL
        AND m.member_state_id IN (${marks(defenderIds)})
        AND m.confederation_state_id NOT IN (${marks([...attackerIds, ...defenderIds])})
        AND NOT EXISTS (
          SELECT 1 FROM simulation_confederation_members own
           WHERE own.confederation_state_id = m.confederation_state_id AND own.member_state_id IN (${marks(attackerIds)}))
        AND NOT EXISTS (
          SELECT 1 FROM simulation_war_participants kf
           INNER JOIN simulation_war_participants target ON target.war_id = kf.war_id AND target.side <> kf.side
           INNER JOIN simulation_wars w ON w.id = kf.war_id
           WHERE w.status = 'active' AND kf.status = 'active' AND target.status = 'active'
             AND kf.state_id = m.confederation_state_id AND target.state_id = m.member_state_id)
      ORDER BY m.confederation_state_id;`,
    [simulationId, ...defenderIds, ...attackerIds, ...defenderIds, ...attackerIds]
  );
  return rows.map((row) => Number(row.id));
}

async function hasPeacePactWith(simulationId, confederationId, attackerIds) {
  try {
    await ensureNoNonAggressionConflict(simulationId, [confederationId], attackerIds, 'Ulazak u rat protiv ove strane');
    return false;
  } catch (error) {
    if (error.code === 'non_aggression_pact_active') return true;
    throw error;
  }
}

async function joinDefendingConfederations(simulationId, warId, attackerIds, defenderIds) {
  if (!attackerIds.length || !defenderIds.length) return;
  const turn = await findTurnNumber(simulationId);
  for (const confederationId of await listDefendingConfederationIds(simulationId, attackerIds, defenderIds)) {
    // Mirovni pakt o nenapadanju drzi KF van rata, ali ne obara objavu rata clanici.
    if (await hasPeacePactWith(simulationId, confederationId, attackerIds)) continue;
    // Sporazume sa KF krsi napadac, ne KF koja brani clanicu.
    await breakTreatiesOnWar(simulationId, attackerIds, [confederationId], turn);
    await joinWarParticipants(simulationId, warId, { side: 'B', participantIds: [confederationId] });
  }
}

export { joinDefendingConfederations };
