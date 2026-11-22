import { buildKnowledgeByState, resolveWorldKnowledgeAverage, sumKnowledge } from '../../../../shared/education/index.js';
import { all } from '../../config/database.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';

// Indeks znanja (REQ-SW-261): univerziteti u neokupiranim gradovima drzave koja drzi grad i inzenjeri po drzavi rada.
function computeKnowledgeByState({ universities, engineers, cityById, map }) {
  const operating = universities.filter((university) => {
    const city = cityById.get(university.cityId);
    return city && !isCityOccupied(map, city);
  });
  return buildKnowledgeByState(
    operating.map((university) => ({ stateId: cityById.get(university.cityId).stateId, level: university.level })),
    engineers.map((engineer) => ({ workStateId: engineer.workStateId, level: engineer.level }))
  );
}

async function listParticipatingStates(simulationId) {
  const states = await all('SELECT id, is_confederation FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;', [simulationId]);
  const members = await all('SELECT confederation_state_id, member_state_id FROM simulation_confederation_members WHERE simulation_id = ?;', [simulationId]);
  const membersOf = new Map();
  members.forEach((row) => {
    const key = Number(row.confederation_state_id);
    membersOf.set(key, [...(membersOf.get(key) ?? []), Number(row.member_state_id)]);
  });
  return states.map((row) => ({ id: Number(row.id), isConfederation: Number(row.is_confederation) === 1, memberIds: membersOf.get(Number(row.id)) ?? [] }));
}

// Indeks svake drzave (konfederacija = zbir clanica i sopstvenog); prosek i rang medju naseljenim drzavama bez konfederacija
// (iste drzave kao u seljenju inzenjera).
async function loadStateKnowledge(simulationId) {
  const cities = await listSimulationCities(simulationId);
  const byState = computeKnowledgeByState({
    universities: await listSimulationUniversities(simulationId),
    engineers: await listSimulationEngineers(simulationId),
    cityById: new Map(cities.map((city) => [city.id, city])),
    map: await findSimulationMap(simulationId)
  });
  const states = await listParticipatingStates(simulationId);
  const empty = sumKnowledge([]);
  const own = (id) => byState.get(id) ?? empty;
  const result = new Map(states.map((state) => [
    state.id,
    state.isConfederation ? sumKnowledge([own(state.id), ...state.memberIds.map(own)]) : { ...own(state.id) }
  ]));
  const populated = new Set(cities.filter((city) => city.population > 0).map((city) => city.stateId));
  const ranked = states.filter((state) => !state.isConfederation && populated.has(state.id)).sort((left, right) => result.get(right.id).index - result.get(left.id).index);
  const worldAverage = resolveWorldKnowledgeAverage(ranked.map((state) => result.get(state.id).index));
  ranked.forEach((state, position) => Object.assign(result.get(state.id), { rank: position + 1 }));
  return { byState: result, worldAverage, rankedCount: ranked.length };
}

export { computeKnowledgeByState, loadStateKnowledge };
