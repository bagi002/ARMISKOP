import { all } from '../../config/database.js';
import { PREMIER_AFTER_ORDER, PREMIER_BEFORE_ORDER, PREMIER_POST } from '../../../../shared/government/index.js';
import { withPhaseCache } from '../../repositories/cache/phaseCache.js';
import { insertMandateReport } from '../../repositories/government/mandateReportRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { addSkipped, createGeneralReport, finalizeReport } from '../general/generalReport.js';
import { findPostHolder } from '../government/governmentHolder.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { checkBudgetRequestCompliance } from '../confederation/budgetRequestComplianceService.js';
import { answerPeaceOffers } from './premierPeaceAnswerService.js';
import { PREMIER_HANDLERS, loadPremierOptions, planPremierOption } from './premierPlanService.js';
import { loadPremierWorld } from './premierWorldService.js';

// Obracun premijera posle upisanog poteza (REQ-SW-410): faza "before" (imenovanja, profil, budzet, ministri) prije
// ministra odbrane, faza "after" (rat, mir) posle generala. Greska opcije ili drzave ne obara potez.
async function listPremierStates(simulationId) {
  return all(
    `SELECT DISTINCT m.state_id FROM simulation_mandates m
     INNER JOIN simulation_states s ON s.id = m.state_id AND COALESCE(s.is_un_entity, 0) = 0
     WHERE m.simulation_id = ? AND m.post = ? AND m.enabled = 1 ORDER BY m.state_id ASC;`,
    [simulationId, PREMIER_POST]
  );
}

async function runPremierOption(simulationId, stateId, key, options, turnNumber) {
  try {
    const world = await loadPremierWorld(simulationId, stateId);
    const plan = await planPremierOption(key, world, options, turnNumber);
    const report = createGeneralReport(0);
    addSkipped(report, plan.skipped);
    if (world) await PREMIER_HANDLERS[key].execute({ simulationId, stateId, world, plan, params: options[key].params, report, turnNumber });
    return finalizeReport(report, plan.notes ?? []);
  } catch (error) {
    console.error(`Premijer drzave ${stateId}, opcija ${key}:`, error);
    return { available: 0, spent: 0, actions: [], skipped: [{ text: `Greska: ${error.message}` }] };
  }
}

// Vraca Map(stateId -> Map(optionKey -> izvjestaj)); izvjestaji se upisuju na kraju faze. Mapa i susjedstvo se
// dijele kroz kes faze (REQ-SW-476); odgovori na ponude mira rade posle, sa svjezim stanjem.
function runPhase(simulationId, order, turnNumber) {
  return withPhaseCache(() => runStates(simulationId, order, turnNumber));
}

async function runStates(simulationId, order, turnNumber) {
  const reports = new Map();
  for (const row of await listPremierStates(simulationId)) {
    const stateId = Number(row.state_id);
    try {
      const options = await loadPremierOptions(stateId);
      const byKey = new Map();
      for (const key of order.filter((entry) => options[entry].enabled)) {
        byKey.set(key, await runPremierOption(simulationId, stateId, key, options, turnNumber));
      }
      reports.set(stateId, byKey);
    } catch (error) {
      console.error(`Premijer drzave ${stateId} nije odradio potez:`, error);
    }
  }
  return reports;
}

async function writeReports(simulationId, reports, turnNumber) {
  for (const [stateId, byKey] of reports) {
    const holderId = (await findPostHolder(stateId, PREMIER_POST))?.id ?? null;
    for (const [optionKey, plan] of byKey) {
      await insertMandateReport({ simulationId, stateId, post: PREMIER_POST, optionKey, turnNumber, holderId, plan });
    }
  }
}

// Poslije budzeta vlada: provjera ispunjenja budzetskih zahtjeva KF ide u izvjestaj budzeta premijera KF (REQ-SW-876).
async function appendBudgetCompliance(simulationId, reports, turnNumber) {
  try {
    const texts = await withTransaction(() => checkBudgetRequestCompliance(simulationId, turnNumber));
    for (const [stateId, lines] of texts) {
      const report = reports.get(stateId)?.get('premier.budget');
      if (report) lines.forEach((text) => report.actions.push({ text }));
    }
  } catch (error) {
    console.error('Provjera budzetskih zahtjeva KF nije uradjena:', error);
  }
}

// phase: 'before' | 'after'. U fazi "after" mir ide u dvije faze: prvo sve ponude, pa odgovori premijera.
async function applyPremierTurns(simulationId, phase) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const reports = await runPhase(simulationId, phase === 'before' ? PREMIER_BEFORE_ORDER : PREMIER_AFTER_ORDER, turnNumber);
  if (phase === 'before') await appendBudgetCompliance(simulationId, reports, turnNumber);
  if (phase === 'after') {
    try {
      for (const [stateId, texts] of await answerPeaceOffers(simulationId)) {
        const report = reports.get(stateId)?.get('premier.peace');
        if (report) texts.forEach((text) => report.actions.push({ text }));
      }
    } catch (error) {
      console.error('Premijeri nisu odgovorili na ponude mira:', error);
    }
  }
  await writeReports(simulationId, reports, turnNumber);
}

export { applyPremierTurns };
