import { all } from '../../config/database.js';
import { loadScheduledArmyNames } from '../stateNames/stateNameScheduleService.js';
import { findMapTemplateByName } from './mapCatalogService.js';

// Imena vojski iz scenarija mape (npr. Balkan 1960 armyNames) za AI createArmy (REQ-SW-608).
// REQ-SW-750: drzava sa rasporedom imena dobija naziv svog perioda i imena sa starta, i poslije promjene
// imena drzave (scenario je kljucan po imenu sa starta, npr. "NR Hrvatska", a drzava se zove "SR Hrvatska").
async function loadPlannedArmyNames(simulationId, stateName, stateId = null) {
  if (stateId !== null && stateId !== undefined) {
    const scheduled = await loadScheduledArmyNames(simulationId, stateId);
    if (scheduled) return scheduled;
  }
  const [row] = await all('SELECT map_name FROM simulations WHERE id = ?;', [simulationId]);
  const template = findMapTemplateByName(row?.map_name);
  const planned = template?.scenario?.armyNames?.[stateName];
  return Array.isArray(planned) ? planned.map((name) => String(name).trim()).filter(Boolean) : [];
}

export { loadPlannedArmyNames };
