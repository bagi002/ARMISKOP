import { STATE_BUDGET, resolveNationalShare } from '../../../../shared/economy/index.js';
import { planExileKinGrowth, resolveGovernmentCostFactors } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { loadCityBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { investForeignBirthShare } from '../kinSupport/foreignBirthShareService.js';
import { listAiControlledStateIds, usesAiStates } from '../multiplayer/aiStateControl.js';

// AI vlada u egzilu ulaze u rast svoje nacije u gradovima jurisdikcije (REQ-SW-707); jedno ulaganje po potezu.

async function listDrivenExiles(simulationId, exileStateIds) {
  if (await usesAiStates(simulationId)) {
    const ai = await listAiControlledStateIds(simulationId);
    return [...exileStateIds].filter((id) => ai.has(id));
  }
  const rows = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NULL AND absorbed_into_state_id IS NULL;', [simulationId]);
  const free = new Set(rows.map((row) => Number(row.id)));
  return [...exileStateIds].filter((id) => free.has(id));
}

async function planForExile(simulationId, stateId, jurisdictionId, context) {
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
  return planExileKinGrowth({ cities, balance: balances[STATE_BUDGET.INFRASTRUCTURE], costFactor });
}

async function applyExileKinGrowthTurn(simulationId) {
  const { exileStateIds, jurisdictionOf } = await loadExileJurisdictions(simulationId);
  const driven = await listDrivenExiles(simulationId, exileStateIds);
  if (!driven.length) return { updated: [] };
  const context = {
    cityRows: await all('SELECT id, state_id, name, population FROM simulation_cities WHERE simulation_id = ?;', [simulationId]),
    compositions: await loadCityCompositions(simulationId),
    nationalities: await loadStateNationalityMap(simulationId)
  };
  const updated = [];
  for (const stateId of driven) {
    const jurisdictionId = jurisdictionOf.get(stateId) ?? null;
    if (jurisdictionId === null) continue;
    try {
      const plan = await planForExile(simulationId, stateId, jurisdictionId, context);
      if (!plan) continue;
      await investForeignBirthShare(simulationId, stateId, { cityId: plan.cityId, points: plan.points });
      updated.push({ stateId, ...plan });
    } catch (error) {
      console.error(`Rast nacije vlade u egzilu ${stateId} nije uspio:`, error.message);
    }
  }
  return { updated };
}

export { applyExileKinGrowthTurn };
