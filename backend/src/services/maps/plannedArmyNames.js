import { all } from '../../config/database.js';
import { listStateNameScheduleRows } from '../../repositories/stateNames/stateNameScheduleRepository.js';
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

// Broj vojski koji scenario predvidja za drzavu (REQ-SW-766); 0 = scenario ne kaze nista.
// Raspored imena daje samo nova imena iste vojske, pa se broje imena sa starta.
async function countPlannedArmies(simulationId, stateName, stateId) {
  const row = (await listStateNameScheduleRows(simulationId)).find((entry) => entry.stateId === Number(stateId));
  if (row) return row.baseArmyNames.filter((name) => name !== `Vojska ${row.baseName}`).length;
  return (await loadPlannedArmyNames(simulationId, stateName)).length;
}

export { countPlannedArmies, loadPlannedArmyNames };
