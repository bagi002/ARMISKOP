import { all } from '../config/database.js';
import { groupExilesByNationality, resolveExileStateIds } from '../models/simulationCityEconomyModel.js';
import { loadCityCompositions } from './simulationCityNationalityRepository.js';
import { loadStateNationalityMap } from './nationality/nationalityCatalogRepository.js';
import { findSimulationMapForEconomy } from './simulationMapRepository.js';
import { loadSimulationGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import { loadMinistryFactoryInvestments } from './simulationMinistryDirectiveRepository.js';
import { findSimulationTurnNumber } from './simulationCityRepository.js';
import { loadExileJurisdictions } from './exile/exileJurisdictionRepository.js';

async function listExileStateIds(simulationId, map) {
  if (!map) return new Set();
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND is_confederation = 0 AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  return resolveExileStateIds(rows.map((row) => Number(row.id)), map.holders);
}

// Kontekst za prihod gradova (resolveCityEconomy): mapa, nacionalni sastav, vlade u egzilu, bonusi vlada
// i ulaganja ministara industrije u proslom potezu (oznaka na fabrici). jurisdictionOf: porez dijaspore
// samo iz gradova drzave jurisdikcije (REQ-SW-697).
async function loadCityEconomyContext(simulationId, loadedMap = undefined) {
  const map = loadedMap === undefined ? await findSimulationMapForEconomy(simulationId) : loadedMap;
  const exileStateIds = await listExileStateIds(simulationId, map);
  const nationalityByState = await loadStateNationalityMap(simulationId);
  return {
    map,
    compositions: await loadCityCompositions(simulationId),
    exileStateIds,
    nationalityByState,
    exilesByNationality: groupExilesByNationality(exileStateIds, nationalityByState),
    jurisdictionOf: (await loadExileJurisdictions(simulationId, map)).jurisdictionOf,
    governmentBonuses: await loadSimulationGovernmentBonuses(simulationId),
    ministerInvestments: await loadMinistryFactoryInvestments(simulationId, (await findSimulationTurnNumber(simulationId)) - 1)
  };
}

export { listExileStateIds, loadCityEconomyContext };
