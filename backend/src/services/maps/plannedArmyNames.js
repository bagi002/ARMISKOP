import { all } from '../../config/database.js';
import { findMapTemplateByName } from './mapCatalogService.js';

// Imena vojski iz scenarija mape (npr. Balkan 1960 armyNames) za AI createArmy (REQ-SW-608).
async function loadPlannedArmyNames(simulationId, stateName) {
  const [row] = await all('SELECT map_name FROM simulations WHERE id = ?;', [simulationId]);
  const template = findMapTemplateByName(row?.map_name);
  const planned = template?.scenario?.armyNames?.[stateName];
  return Array.isArray(planned) ? planned.map((name) => String(name).trim()).filter(Boolean) : [];
}

export { loadPlannedArmyNames };
