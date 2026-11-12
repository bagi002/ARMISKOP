import { all } from '../../config/database.js';
import { normalizeMandateParams } from '../../../../shared/government/index.js';
import { withPhaseCache } from '../../repositories/cache/phaseCache.js';
import { insertMandateReport } from '../../repositories/government/mandateReportRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { addSkipped, createGeneralReport, finalizeReport } from '../general/generalReport.js';
import { findPostHolder } from '../government/governmentHolder.js';
import { loadPremierWorld } from '../premier/premierWorldService.js';

// Zajednicki obracun ministara finansija, unutrasnjih i spoljnih poslova (REQ-SW-424, REQ-SW-434).
// handlers: { [optionKey]: { plan(world, params, turnNumber), execute({ simulationId, stateId, world, plan, params, report, turnNumber }) } }.
async function listPostStates(simulationId, post, order) {
  const placeholders = order.map(() => '?').join(', ');
  return all(
    `SELECT DISTINCT m.state_id FROM simulation_mandates m
     INNER JOIN simulation_states s ON s.id = m.state_id AND COALESCE(s.is_un_entity, 0) = 0
     WHERE m.simulation_id = ? AND m.post = ? AND m.enabled = 1 AND m.option_key IN (${placeholders}) ORDER BY m.state_id ASC;`,
    [simulationId, post, ...order]
  );
}

async function loadPostOptions(stateId, post, order) {
  const options = {};
  for (const key of order) {
    const state = await loadMandateOptionState(stateId, key, post);
    options[key] = { enabled: state.enabled, params: normalizeMandateParams(key, state.params) };
  }
  return options;
}

async function runOption(simulationId, stateId, key, options, handlers, turnNumber) {
  try {
    const world = await loadPremierWorld(simulationId, stateId);
    const params = options[key].params;
    const plan = world ? await handlers[key].plan(world, params, turnNumber) : { actions: [], skipped: ['UN nema vladu.'], notes: [] };
    const report = createGeneralReport(0);
    addSkipped(report, plan.skipped ?? []);
    if (world) await handlers[key].execute({ simulationId, stateId, world, plan, params, report, turnNumber });
    return finalizeReport(report, plan.notes ?? []);
  } catch (error) {
    console.error(`Drzava ${stateId}, opcija ${key}:`, error);
    return { available: 0, spent: 0, actions: [], skipped: [{ text: `Greska: ${error.message}` }] };
  }
}

async function writeReports(simulationId, post, reports, turnNumber) {
  for (const [stateId, byKey] of reports) {
    const holderId = (await findPostHolder(stateId, post))?.id ?? null;
    for (const [optionKey, plan] of byKey) {
      await insertMandateReport({ simulationId, stateId, post, optionKey, turnNumber, holderId, plan });
    }
  }
}

async function runStates(simulationId, { post, order, handlers }, turnNumber) {
  const reports = new Map();
  for (const row of await listPostStates(simulationId, post, order)) {
    const stateId = Number(row.state_id);
    try {
      const options = await loadPostOptions(stateId, post, order);
      const byKey = new Map();
      for (const key of order.filter((entry) => options[entry].enabled)) {
        byKey.set(key, await runOption(simulationId, stateId, key, options, handlers, turnNumber));
      }
      reports.set(stateId, byKey);
    } catch (error) {
      console.error(`Drzava ${stateId}, funkcija ${post}:`, error);
    }
  }
  return reports;
}

// Vraca Map(stateId -> Map(optionKey -> izvjestaj)); izvjestaji su vec upisani. Mapa i susjedstvo se dijele kroz
// kes faze (REQ-SW-476); radnja koja mijenja mapu (ustanak) ga brise.
async function runCabinetPhase(simulationId, config) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const reports = await withPhaseCache(() => runStates(simulationId, config, turnNumber));
  await writeReports(simulationId, config.post, reports, turnNumber);
  return reports;
}

// Pregled "sta bih uradio sledeceg poteza" (REQ-SW-433, REQ-SW-442): isti planovi kao obracun.
async function buildCabinetPreview(simulationId, stateId, { post, order, handlers }) {
  const options = await loadPostOptions(stateId, post, order);
  const world = await loadPremierWorld(simulationId, stateId);
  const turnNumber = (await findSimulationTurnNumber(simulationId)) + 1;
  const preview = {};
  for (const key of order) {
    try {
      const plan = world ? await handlers[key].plan(world, options[key].params, turnNumber) : { actions: [], skipped: [], notes: [] };
      preview[key] = {
        actions: plan.actions.map((action) => ({ text: action.reason })),
        skipped: (plan.skipped ?? []).map((entry) => (typeof entry === 'string' ? entry : entry.text)),
        notes: plan.notes ?? []
      };
    } catch (error) {
      preview[key] = { actions: [], skipped: [`Greska pregleda: ${error.message}`], notes: [] };
    }
  }
  return preview;
}

export { buildCabinetPreview, loadPostOptions, runCabinetPhase };
