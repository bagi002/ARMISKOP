import { STATE_BUDGET, resolveNationalShare } from '../../../../shared/economy/index.js';
import { REVANCHE, planExileKinGrowth, resolveGovernmentCostFactors, resolveUprisingThreshold } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { listRevanchePairs } from '../../repositories/government/revancheRepository.js';
import { loadCityBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { investForeignBirthShare } from '../kinSupport/foreignBirthShareService.js';
import { listDrivenExiles } from './drivenExiles.js';

// AI vlada u egzilu ulaze u rast svoje nacije u gradovima jurisdikcije (REQ-SW-707); jedno ulaganje po potezu.
// Ustanicka drzava poslije mira isto radi u drzavi od koje se otcijepila, manjim dijelom kase (REQ-SW-805).

async function planForExile(simulationId, stateId, jurisdictionId, context, revanche = false) {
  const balances = await loadPotBalances(stateId);
  if (!balances) return null;
  const nationalityId = context.nationalities.get(stateId);
  const cities = [];
  for (const row of context.cityRows.filter((city) => Number(city.state_id) === Number(jurisdictionId))) {
    const births = await loadCityBirthShares(Number(row.id));
    cities.push({
      id: Number(row.id), name: row.name, population: Number(row.population) || 0,
      liveShare: resolveNationalShare(context.compositions.get(Number(row.id)), nationalityId),
      birthPercent: Number(births.get(nationalityId) ?? 0)
    });
  }
  const costFactor = resolveGovernmentCostFactors(await loadStateGovernmentBonuses(stateId)).infrastructure;
  // Rast nacije van svoje drzave placa kasa Spoljne obaveze (Issue #269).
  const balance = balances[STATE_BUDGET.FOREIGN];
  if (!revanche) return planExileKinGrowth({ cities, balance, costFactor });
  const threshold = resolveUprisingThreshold(await loadStateGovernmentBonuses(jurisdictionId));
  return planExileKinGrowth({ cities, balance, costFactor, threshold, budgetShare: REVANCHE.kinGrowthBudgetShare });
}

// [{ stateId, jurisdictionId, revanche }]: vlade u egzilu i ustanicke drzave iz zavrsenog ustanka (prvi par po drzavi).
async function listKinGrowthJobs(simulationId) {
  const { exileStateIds, jurisdictionOf } = await loadExileJurisdictions(simulationId);
  const jobs = new Map([...exileStateIds].map((id) => [id, { stateId: id, jurisdictionId: jurisdictionOf.get(id) ?? null, revanche: false }]));
  for (const pair of await listRevanchePairs(simulationId)) {
    if (!jobs.has(pair.rebelId)) jobs.set(pair.rebelId, { stateId: pair.rebelId, jurisdictionId: pair.targetId, revanche: true });
  }
  const driven = new Set(await listDrivenExiles(simulationId, new Set(jobs.keys())));
  return [...jobs.values()].filter((job) => driven.has(job.stateId) && job.jurisdictionId !== null);
}

async function applyExileKinGrowthTurn(simulationId) {
  const jobs = await listKinGrowthJobs(simulationId);
  if (!jobs.length) return { updated: [] };
  const context = {
    cityRows: await all('SELECT id, state_id, name, population FROM simulation_cities WHERE simulation_id = ?;', [simulationId]),
    compositions: await loadCityCompositions(simulationId),
    nationalities: await loadStateNationalityMap(simulationId)
  };
  const updated = [];
  for (const { stateId, jurisdictionId, revanche } of jobs) {
    try {
      const plan = await planForExile(simulationId, stateId, jurisdictionId, context, revanche);
      if (!plan) continue;
      await investForeignBirthShare(simulationId, stateId, { cityId: plan.cityId, points: plan.points });
      updated.push({ stateId, ...plan });
    } catch (error) {
      console.error(`Rast nacije drzave ${stateId} u drzavi ${jurisdictionId} nije uspio:`, error.message);
    }
  }
  return { updated };
}

export { applyExileKinGrowthTurn };
