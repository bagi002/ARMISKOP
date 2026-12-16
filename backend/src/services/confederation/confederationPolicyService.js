import { resolveConfederationPolicy } from '../../../../shared/confederation/confederationPolicy.js';
import { all } from '../../config/database.js';
import { findMapTemplateByName } from '../maps/mapCatalogService.js';

// Politika ustupaka KF (REQ-SW-849): raspored se cita iz preseta po imenu mape partije (i staro ime
// "Balkan 1960"), pa vazi i za postojece partije bez izmjene baze. Kljuc je ime KF sa starta
// (base_name iz rasporeda imena), a bez rasporeda imena trenutno ime KF.
async function loadConfederationPolicy(simulationId, confederationId) {
  const [row] = await all(
    `SELECT s.map_name AS mapName, s.current_year AS year, k.name AS currentName, n.base_name AS baseName
       FROM simulations s
       LEFT JOIN simulation_states k ON k.simulation_id = s.id AND k.id = ?
       LEFT JOIN simulation_state_name_schedules n ON n.simulation_id = s.id AND n.state_id = k.id
      WHERE s.id = ?;`,
    [confederationId, simulationId]
  );
  if (!row) return resolveConfederationPolicy([], null);
  const schedules = findMapTemplateByName(row.mapName)?.scenario?.confederationPolicy ?? {};
  const schedule = schedules[row.baseName] ?? schedules[row.currentName] ?? [];
  return resolveConfederationPolicy(schedule, row.year);
}

export { loadConfederationPolicy };
