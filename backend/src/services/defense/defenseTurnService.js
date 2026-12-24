import { all } from '../../config/database.js';
import { DEFENSE_RUN_ORDER } from '../../../../shared/military/index.js';
import { withPhaseCache } from '../../repositories/cache/phaseCache.js';
import { insertMandateReport } from '../../repositories/government/mandateReportRepository.js';
import { loadDefenseWorld } from '../../repositories/defense/defenseWorldRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { addSkipped, createGeneralReport, finalizeReport } from '../general/generalReport.js';
import { findPostHolder } from '../government/governmentHolder.js';
import { DEFENSE_POST, loadDefenseOptions, planDefenseOption } from './defensePlanService.js';
import { DEFENSE_EXECUTORS } from './defenseExecutors.js';
// Obracun ministra odbrane posle upisanog poteza, prije generala (REQ-SW-403): svaka opcija sa svjezim stanjem,
// izvjestaj po opciji; greska opcije ili drzave ne obara potez.
// Napomena: Full AI bootstrap se NE radi ovdje — igrac sa vojskom ne smije dobiti AI (REQ-SW-559).
async function listDefenseStates(simulationId) {
  return all(
    `SELECT DISTINCT m.state_id FROM simulation_mandates m
     INNER JOIN simulation_states s ON s.id = m.state_id AND COALESCE(s.is_un_entity, 0) = 0
     WHERE m.simulation_id = ? AND m.post = ? AND m.enabled = 1 ORDER BY m.state_id ASC;`,
    [simulationId, DEFENSE_POST]
  );
}

async function runDefenseOption(simulationId, stateId, key, options) {
  const world = await loadDefenseWorld(simulationId, stateId);
  const plan = await planDefenseOption(key, world, options);
  const report = createGeneralReport(0);
  addSkipped(report, plan.skipped);
  await DEFENSE_EXECUTORS[key]({ simulationId, stateId, world, plan, params: options[key].params, report });
  return finalizeReport(report, plan.notes ?? []);
}

async function runStateDefense(simulationId, stateId, turnNumber) {
  const options = await loadDefenseOptions(stateId);
  const holderId = (await findPostHolder(stateId, DEFENSE_POST))?.id ?? null;
  for (const key of DEFENSE_RUN_ORDER) {
    if (!options[key].enabled) continue;
    let plan;
    try {
      plan = await runDefenseOption(simulationId, stateId, key, options);
    } catch (error) {
      console.error(`Ministar odbrane države ${stateId}, opcija ${key}:`, error);
      plan = { available: 0, spent: 0, actions: [], skipped: [{ text: `Greška: ${error.message}` }] };
    }
    await insertMandateReport({ simulationId, stateId, post: DEFENSE_POST, optionKey: key, turnNumber, holderId, plan });
  }
}

// Mapa, gradovi i poeni se u fazi ne mijenjaju i dijele se kroz kes faze (REQ-SW-476).
async function applyDefenseTurns(simulationId) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  await withPhaseCache(async () => {
    for (const row of await listDefenseStates(simulationId)) {
      try {
        await runStateDefense(simulationId, Number(row.state_id), turnNumber);
      } catch (error) {
        console.error(`Ministar odbrane države ${row.state_id} nije odradio potez:`, error);
      }
    }
  });
}

export { applyDefenseTurns };
