import { all } from '../../config/database.js';
import { GENERAL_RUN_ORDER } from '../../../../shared/military/index.js';
import { generalPost } from '../../../../shared/government/index.js';
import { invalidatePhaseCache, withPhaseCache } from '../../repositories/cache/phaseCache.js';
import { insertMandateReport } from '../../repositories/government/mandateReportRepository.js';
import { withoutArmyView } from '../../repositories/simulationArmyViewScope.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { NEEDS_OFFERS, USES_WORLD, isPeaceGarrisonEnabled, loadGeneralContext, loadGeneralOptions, planOption, resolveGrowth } from './generalPlanService.js';
import { addSkipped, createGeneralReport, finalizeReport } from './generalReport.js';
import { executeMoveFight, executeReorganize, executeReserveMoves } from './generalUnitExecutors.js';
import { enforceArmyBranches } from './generalBranchExecutor.js';
import { executeBuy, executeModernize, executeRecruit, executeRefill, executeRetire } from './generalLogisticsExecutors.js';
import { prepareUnArmyGenerals } from '../un/unArmyGeneralService.js';
import { markArmyGuerrilla } from '../exile/guerrillaService.js';

// Obracun generala posle upisanog poteza (REQ-SW-391): svaka opcija sa svjezim stanjem, izvjestaj po opciji;
// greska opcije ili vojske ne obara potez.
const EXECUTORS = Object.freeze({
  'general.retire': executeRetire,
  'general.refill': executeRefill,
  'general.recruit': executeRecruit,
  'general.reorganize': executeReorganize,
  'general.modernize': executeModernize,
  'general.buy': executeBuy,
  'general.reserveMoves': executeReserveMoves,
  'general.moveFight': executeMoveFight
});

async function listGeneralArmies(simulationId) {
  return all(
    `SELECT DISTINCT m.state_id, m.army_id FROM simulation_mandates m
     INNER JOIN simulation_armies a ON a.id = m.army_id AND a.state_id = m.state_id AND a.is_allied_deployment = 0
     WHERE m.simulation_id = ? AND m.army_id IS NOT NULL AND m.enabled = 1 AND m.option_key LIKE 'general.%'
     ORDER BY m.army_id ASC;`,
    [simulationId]
  );
}

async function runGeneralOption({ simulationId, stateId, armyId, key, params, defenseFactor, buyEnabled, growth = null, peaceGarrisons = false }) {
  // Vlada u egzilu: sve kopnene jedinice su gerila prije plana kretanja (REQ-SW-701).
  if (key === 'general.moveFight' && (await markArmyGuerrilla(simulationId, stateId, armyId)) > 0) invalidatePhaseCache();
  const context = await loadGeneralContext(simulationId, armyId, stateId, { offers: NEEDS_OFFERS.has(key), world: USES_WORLD.has(key), growth });
  context.defenseFactor = defenseFactor;
  context.army.buyEnabled = buyEnabled;
  context.peaceGarrisons = peaceGarrisons;
  const plan = planOption(key, context, params);
  const report = createGeneralReport(context.army.spendable);
  addSkipped(report, plan.skipped);
  await EXECUTORS[key]({ simulationId, armyId, stateId, context, plan, params, report });
  // Mutacija naoruzanja/naredjenja: sljedeca opcija mora vidjeti svjeze stekove (REQ-SW-562).
  if ((report.actions?.length ?? 0) > 0 || (report.spent ?? 0) > 0) invalidatePhaseCache();
  return finalizeReport(report, plan.notes);
}

async function runArmyGeneral(simulationId, stateId, armyId, turnNumber) {
  const options = await loadGeneralOptions(stateId, armyId);
  const post = generalPost(armyId);
  const defenseFactor = options['general.moveFight'].params.defenseFactor;
  const branchPlan = await enforceArmyBranches(simulationId, armyId).catch((error) => {
    console.error(`General vojske ${armyId}, vidovi vojske:`, error);
    return null;
  });
  // Vidovi se upisuju u izvjestaj reorganizacije; bez te opcije dobijaju svoj izvjestaj pod istim kljucem.
  if (branchPlan && !options['general.reorganize'].enabled) {
    await insertMandateReport({ simulationId, stateId, post, optionKey: 'general.reorganize', turnNumber, holderId: null, plan: branchPlan });
  }
  for (const key of GENERAL_RUN_ORDER) {
    if (!options[key].enabled) continue;
    let plan;
    try {
      plan = await runGeneralOption({
        simulationId, stateId, armyId, key, params: options[key].params, defenseFactor, buyEnabled: options['general.buy'].enabled,
        growth: resolveGrowth(options), peaceGarrisons: isPeaceGarrisonEnabled(options)
      });
    } catch (error) {
      console.error(`General vojske ${armyId}, opcija ${key}:`, error);
      plan = { available: 0, spent: 0, actions: [], skipped: [{ text: `Greska: ${error.message}` }] };
    }
    if (key === 'general.reorganize' && branchPlan) {
      plan = { ...plan, actions: [...branchPlan.actions, ...plan.actions], skipped: [...branchPlan.skipped, ...plan.skipped] };
    }
    await insertMandateReport({ simulationId, stateId, post, optionKey: key, turnNumber, holderId: null, plan });
  }
}

async function applyGeneralTurns(simulationId) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  // Mirovni kontingenti: istekao period → povratak donoru (REQ-SW-554).
  try {
    const { returnExpiredPeacekeepingContingents } = await import('../un/unPeacekeepingService.js');
    await returnExpiredPeacekeepingContingents(simulationId);
  } catch (error) {
    console.error('Povratak mirovnih kontingenata nije uspio:', error);
  }
  // UN vojske: ukljuci AI generala i ciljeve iz mandata prije izvrsenja (REQ-SW-552).
  try {
    await prepareUnArmyGenerals(simulationId);
  } catch (error) {
    console.error('Priprema UN generala nije uspjela:', error);
  }
  // Mapa, stekovi i gradovi se dijele dok opcija nista ne promijeni (REQ-SW-476/562).
  await withPhaseCache(async () => {
    for (const row of await listGeneralArmies(simulationId)) {
      try {
        await withoutArmyView(() => runArmyGeneral(simulationId, Number(row.state_id), Number(row.army_id), turnNumber));
      } catch (error) {
        console.error(`General vojske ${row.army_id} nije odradio potez:`, error);
      }
    }
  });
}

export { applyGeneralTurns };
