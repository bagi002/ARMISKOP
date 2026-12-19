import { all, run } from '../../config/database.js';
import { loadMovementRelations } from '../../repositories/movement/movementRelationsRepository.js';
import { cancelGroupOrder, issueGroupOrder } from '../../repositories/movement/unitOrderRepository.js';
import { loadArmyMobilization } from '../../repositories/movement/mobilizationCityRepository.js';
import { buildVisibleMapUnits } from './mapUnitsService.js';

// Naredjenja i bazni grad vojske (REQ-SW-347, REQ-SW-352); odgovor su azurirane jedinice mape.
function toId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error(`${label} nije ispravan.`);
  return id;
}

async function issueGroupOrderRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = toId(simulationIdValue, 'Id simulacije');
  // Igraceva naredjenja se oznacavaju da ih AI general ne pregazi (REQ-SW-560).
  const skipped = await issueGroupOrder(
    simulationId,
    toId(armyIdValue, 'Id vojske'),
    toId(groupIdValue, 'Id grupe'),
    payload ?? {},
    { issuedBy: 'player' }
  );
  return { units: await buildVisibleMapUnits(simulationId), skipped };
}

async function cancelGroupOrderRecord(simulationIdValue, armyIdValue, groupIdValue) {
  const simulationId = toId(simulationIdValue, 'Id simulacije');
  await cancelGroupOrder(simulationId, toId(armyIdValue, 'Id vojske'), toId(groupIdValue, 'Id grupe'));
  return { units: await buildVisibleMapUnits(simulationId) };
}

// Bazni grad mora biti grad koji drzi drzava vojske (konfederacija: clanice, UN: clanice UN-a).
async function setArmyBaseCity(simulationIdValue, armyIdValue, payload) {
  const simulationId = toId(simulationIdValue, 'Id simulacije');
  const armyId = toId(armyIdValue, 'Id vojske');
  const [army] = await all('SELECT id, state_id FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, armyId]);
  if (!army) throw new Error('Vojska nije pronadjena u ovoj simulaciji.');
  const cityId = payload?.cityId === null || payload?.cityId === undefined || payload?.cityId === '' ? null : toId(payload.cityId, 'Grad');
  if (cityId !== null) {
    const { relations } = await loadMovementRelations(simulationId);
    const own = new Set((relations.ownStates[String(army.state_id)] ?? [Number(army.state_id)]).map(Number));
    const [city] = await all('SELECT id, state_id FROM simulation_cities WHERE simulation_id = ? AND id = ?;', [simulationId, cityId]);
    if (!city || !own.has(Number(city.state_id))) throw new Error('Bazni grad mora biti grad drzave kojoj vojska pripada.');
    // Nove jedinice nastaju u baznom gradu, pa okupiran grad ne moze biti baza (REQ-SW-941); UN ostaje po starom.
    const isUn = (relations.freeMapStates ?? []).includes(Number(army.state_id));
    if (!isUn && !(await loadArmyMobilization(simulationId, armyId)).some((entry) => entry.id === cityId)) {
      throw new Error('Bazni grad mora zvanicno pripadati drzavi; okupirani grad ne moze biti baza.');
    }
  }
  await run('UPDATE simulation_armies SET base_city_id = ? WHERE id = ?;', [cityId, armyId]);
  return { armyId, baseCityId: cityId };
}

export { cancelGroupOrderRecord, issueGroupOrderRecord, setArmyBaseCity };
