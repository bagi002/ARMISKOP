import { all } from '../../config/database.js';
import {
  RELATION_DELTAS,
  TREATY_KINDS,
  relationKey,
  resolveDiplomatEffect,
  resolveRelationForecast
} from '../../../../shared/diplomacy/index.js';
import { disputeRelationDelta } from '../../../../shared/government/territorialDisputePolicy.js';
import { loadTerritorialDisputes } from '../government/territorialDisputeService.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { listActiveTreaties } from '../../repositories/diplomacy/treatyRepository.js';
import { resolveRecallReason } from '../../repositories/embassy/embassyLifecycleRepository.js';
import { listDiplomats } from '../../repositories/embassy/embassyRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';

// Stalni efekti sljedeceg poteza po paru (REQ-SW-654); dogadjaji koji tek dolaze se ne predvidjaju.
async function loadRelationForecaster(simulationId) {
  const nextTurn = (await findTurnNumber(simulationId)) + 1;
  const effects = new Map();
  const add = (left, right, kind, amount) => {
    const key = relationKey(left, right);
    const entry = effects.get(key) ?? { treaties: 0, occupation: 0, disputes: 0, embassies: 0 };
    entry[kind] += amount;
    effects.set(key, entry);
  };
  for (const treaty of await listActiveTreaties(simulationId)) {
    if (treaty.endTurn !== null && treaty.endTurn <= nextTurn) continue;
    add(treaty.stateAId, treaty.stateBId, 'treaties', TREATY_KINDS[treaty.kind].perTurn);
  }
  const map = await findSimulationMap(simulationId);
  const cities = map ? await all('SELECT state_id, map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId]) : [];
  for (const city of cities) {
    const official = resolveCityOfficialStateId(map, { cell: city.map_cell });
    if (official === null || official === Number(city.state_id)) continue;
    add(official, Number(city.state_id), 'occupation', RELATION_DELTAS.occupiedCityPerTurn);
  }
  for (const { leftId, rightId, leftClaims, rightClaims } of await loadTerritorialDisputes(simulationId)) {
    add(leftId, rightId, 'disputes', disputeRelationDelta(leftClaims.length + rightClaims.length));
  }
  for (const diplomat of await listDiplomats(simulationId)) {
    if (await resolveRecallReason(simulationId, diplomat)) continue;
    add(diplomat.stateId, diplomat.hostStateId, 'embassies', resolveDiplomatEffect({ ...diplomat, nextTurn }));
  }
  return (left, right, value) => resolveRelationForecast(value, effects.get(relationKey(left, right)));
}

export { loadRelationForecaster };
