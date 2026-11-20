import { all } from '../config/database.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { insertCity, listSimulationCityNames } from './simulationCityRepository.js';
import { writeCityComposition } from './simulationCityNationalityRepository.js';
import { withTransaction } from './simulationWarWriteHelpers.js';
import { notFoundError, validationError } from '../services/warErrors.js';

// Osnivanje grada na drzanoj celiji (REQ-SW-542): 0 stanovnika, 0 infrastrukture, bez cene.
function cityFoundError(message, code = 'city_found_invalid') {
  return validationError(message, code);
}

async function createFoundedCity(simulationId, stateId, { name, cell }) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) throw cityFoundError('Unesi naziv grada.');
  const targetCell = Number(cell);
  if (!Number.isInteger(targetCell) || targetCell < 0) throw cityFoundError('Izaberi celiju na mapi.');

  const [state] = await all(
    'SELECT id, name, is_un_entity FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, stateId]
  );
  if (!state) throw notFoundError('Drzava nije u simulaciji.', 'state_not_found');
  if (Number(state.is_un_entity) === 1) throw cityFoundError('UN entitet ne osniva gradove.');

  const existingNames = await listSimulationCityNames(simulationId);
  if (existingNames.some((entry) => String(entry).toLowerCase() === trimmed.toLowerCase())) {
    throw cityFoundError('Grad sa tim imenom vec postoji.');
  }

  const map = await findSimulationMap(simulationId);
  if (!map) throw cityFoundError('Mapa simulacije nije dostupna.');
  const local = map.landCells.findIndex((entry) => Number(entry) === targetCell);
  if (local < 0) throw cityFoundError('Grad se moze osnovati samo na kopnu.');
  if (Number(map.holders[local]) !== Number(stateId)) {
    throw cityFoundError('Celiju mora drzati ova drzava (svoja ili okupirana).');
  }

  const [cityOnCell] = await all(
    'SELECT id FROM simulation_cities WHERE simulation_id = ? AND map_cell = ?;',
    [simulationId, targetCell]
  );
  if (cityOnCell) throw cityFoundError('Na celiji vec postoji grad.');

  const [airBase] = await all(
    'SELECT id FROM simulation_air_bases WHERE simulation_id = ? AND map_cell = ?;',
    [simulationId, targetCell]
  );
  if (airBase) throw cityFoundError('Na celiji vec postoji vazduhoplovna baza.');

  const [{ count: cityCount }] = await all(
    'SELECT COUNT(*) AS count FROM simulation_cities WHERE simulation_id = ? AND state_id = ?;',
    [simulationId, stateId]
  );
  const isCapital = Number(cityCount) === 0;

  return withTransaction(async () => {
    const cityId = await insertCity(simulationId, stateId, {
      name: trimmed,
      cell: targetCell,
      isCapital,
      population: 0,
      infrastructure: 0
    });
    await writeCityComposition(simulationId, cityId, new Map());
    return { cityId, name: trimmed, cell: targetCell, isCapital, stateId: Number(stateId) };
  });
}

export { createFoundedCity };
