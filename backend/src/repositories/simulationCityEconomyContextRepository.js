import { all } from '../config/database.js';
import { resolveExileStateIds } from '../models/simulationCityEconomyModel.js';
import { loadCityCompositions } from './simulationCityNationalityRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { loadSimulationGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import { loadMinistryFactoryInvestments } from './simulationMinistryDirectiveRepository.js';
import { findSimulationTurnNumber } from './simulationCityRepository.js';

async function listExileStateIds(simulationId, map) {
  if (!map) return new Set();
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND is_confederation = 0 AND is_un_entity = 0;',
    [simulationId]
  );
  return resolveExileStateIds(rows.map((row) => Number(row.id)), map.holders);
}

// Kontekst za prihod gradova (resolveCityEconomy): mapa, nacionalni sastav, vlade u egzilu, bonusi vlada
// i ulaganja ministara industrije u proslom potezu (oznaka na fabrici).
async function loadCityEconomyContext(simulationId, loadedMap = undefined) {
  const map = loadedMap === undefined ? await findSimulationMap(simulationId) : loadedMap;
  return {
    map,
    compositions: await loadCityCompositions(simulationId),
    exileStateIds: await listExileStateIds(simulationId, map),
    governmentBonuses: await loadSimulationGovernmentBonuses(simulationId),
    ministerInvestments: await loadMinistryFactoryInvestments(simulationId, (await findSimulationTurnNumber(simulationId)) - 1)
  };
}

export { listExileStateIds, loadCityEconomyContext };
