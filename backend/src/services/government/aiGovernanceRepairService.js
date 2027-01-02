import { all, run } from '../../config/database.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { bootstrapStateMilitaryAi, enableLaterDefenseOptions } from '../defense/defenseAiBootstrapService.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';

// Oporka AI vlade i generala (REQ-SW-689): posle gubitka mandata KF i dalje prima doprinose i gomila novac;
// generali sa state_id != army.state_id se ne izvrsavaju (JOIN u generalTurnService).

async function repairMismatchedGeneralMandates(simulationId) {
  const mismatched = await all(
    `SELECT m.state_id AS wrong_state_id, m.army_id, a.state_id AS army_state_id, m.post, m.option_key
     FROM simulation_mandates m
     INNER JOIN simulation_armies a ON a.id = m.army_id
     WHERE m.simulation_id = ?
       AND m.army_id IS NOT NULL
       AND m.option_key LIKE 'general.%'
       AND m.state_id != a.state_id;`,
    [simulationId]
  );
  if (!mismatched.length) return { moved: 0 };

  // Ako ciljni state vec ima isti (post, option_key), obrisi pogresan red (PK).
  for (const row of mismatched) {
    await run(
      `DELETE FROM simulation_mandates
       WHERE state_id = ? AND post = ? AND option_key = ?
         AND EXISTS (
           SELECT 1 FROM simulation_mandates keep
           WHERE keep.state_id = ? AND keep.post = ? AND keep.option_key = ?
         );`,
      [row.wrong_state_id, row.post, row.option_key, row.army_state_id, row.post, row.option_key]
    );
  }
  await run(
    `UPDATE simulation_mandates
     SET state_id = (
       SELECT a.state_id FROM simulation_armies a WHERE a.id = simulation_mandates.army_id
     )
     WHERE simulation_id = ?
       AND army_id IS NOT NULL
       AND option_key LIKE 'general.%'
       AND state_id != (
         SELECT a.state_id FROM simulation_armies a WHERE a.id = simulation_mandates.army_id
       );`,
    [simulationId]
  );
  await run(
    `UPDATE simulation_general_goals
     SET state_id = (
       SELECT a.state_id FROM simulation_armies a WHERE a.id = simulation_general_goals.army_id
     )
     WHERE simulation_id = ?
       AND state_id != (
         SELECT a.state_id FROM simulation_armies a WHERE a.id = simulation_general_goals.army_id
       );`,
    [simulationId]
  );
  const posts = await all(
    `SELECT state_id, post FROM simulation_mandate_posts
     WHERE simulation_id = ? AND post LIKE 'general:%';`,
    [simulationId]
  );
  for (const row of posts) {
    const armyId = Number(String(row.post).slice('general:'.length));
    if (!(armyId > 0)) continue;
    const [army] = await all('SELECT state_id FROM simulation_armies WHERE id = ?;', [armyId]);
    if (!army) {
      await run('DELETE FROM simulation_mandate_posts WHERE state_id = ? AND post = ?;', [row.state_id, row.post]);
      continue;
    }
    const armyStateId = Number(army.state_id);
    if (armyStateId === Number(row.state_id)) continue;
    await run(
      `INSERT OR IGNORE INTO simulation_mandate_posts (simulation_id, state_id, post, premier_may_tune)
       SELECT simulation_id, ?, post, premier_may_tune FROM simulation_mandate_posts
       WHERE state_id = ? AND post = ?;`,
      [armyStateId, row.state_id, row.post]
    );
    await run('DELETE FROM simulation_mandate_posts WHERE state_id = ? AND post = ?;', [row.state_id, row.post]);
  }
  return { moved: mismatched.length };
}

async function listOrphanAiGovernmentStates(simulationId) {
  const aiIds = await listAiControlledStateIds(simulationId);
  if (!aiIds.size) return [];
  const rows = await all(
    `SELECT s.id AS state_id, s.name
     FROM simulation_states s
     WHERE s.simulation_id = ?
       AND s.id IN (${[...aiIds].map(() => '?').join(',')})
       AND COALESCE(s.is_un_entity, 0) = 0
       AND s.absorbed_into_state_id IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM simulation_mandates m
         WHERE m.state_id = s.id AND m.enabled = 1 AND m.option_key LIKE 'premier.%'
       )
       AND (
         s.is_confederation = 1
         OR EXISTS (SELECT 1 FROM simulation_armies a WHERE a.state_id = s.id)
         OR EXISTS (SELECT 1 FROM simulation_kin_movements k WHERE k.movement_state_id = s.id)
         OR EXISTS (
           SELECT 1 FROM simulation_state_budget_pots p
           WHERE p.state_id = s.id AND p.balance > 10000
         )
       );`,
    [simulationId, ...aiIds]
  );
  return rows.map((row) => ({ stateId: Number(row.state_id), name: row.name }));
}

async function restoreOrphanAiGovernments(simulationId) {
  const orphans = await listOrphanAiGovernmentStates(simulationId);
  if (!orphans.length) return { restored: [] };
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const restored = [];
  for (const orphan of orphans) {
    await bootstrapStateMilitaryAi(simulationId, orphan.stateId, turnNumber);
    restored.push(orphan);
  }
  return { restored };
}

// Poziva se na pocetku obracuna poteza (prije premijera / ministara / generala).
async function repairAiGovernance(simulationId) {
  const generals = await repairMismatchedGeneralMandates(simulationId);
  const governments = await restoreOrphanAiGovernments(simulationId);
  const aiStates = await listAiControlledStateIds(simulationId);
  if (aiStates.size) await enableLaterDefenseOptions(simulationId, aiStates, await findSimulationTurnNumber(simulationId));
  return { generals, governments };
}

export {
  listOrphanAiGovernmentStates,
  repairAiGovernance,
  repairMismatchedGeneralMandates,
  restoreOrphanAiGovernments
};
