import { listCitiesLostToUprisings, listUprisingKinCities } from '../../repositories/government/uprisingGoalRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';

// Ciljevi poslije ustanka (REQ-SW-770): povratak izgubljene teritorije je trajan i prvi cilj drzave,
// a ustanici prvo oslobadjaju gradove u kojima zivi njihovo stanovnistvo.
const RECLAIM_LABEL = 'Povratak teritorije izgubljene u ustanku';
// Ustanak odmah uzima gradove sa 35% sunarodnika, pa je prag za nastavak nizi; pet gradova odjednom drzi snage na okupu.
const LIBERATION_RULE = Object.freeze({ minShare: 0.1, limit: 5 });

// Cilj ide na prvo mjesto, a ostali se pomjeraju za jedno mjesto.
function withReclaimGoal(goals, stateId, cityIds) {
  if (!cityIds.length) return goals;
  return [
    {
      id: `uprising-reclaim-${stateId}`, stateId, kind: 'control_cities', label: RECLAIM_LABEL,
      priority: 1, params: { cityIds }, status: 'active'
    },
    ...goals.map((goal) => ({ ...goal, priority: goal.priority + 1 }))
  ];
}

async function listLiberationCityIds(simulationId, stateId) {
  const nationalityId = (await loadStateNationalityMap(simulationId)).get(Number(stateId));
  if (nationalityId === undefined || nationalityId === null) return [];
  return listUprisingKinCities(simulationId, stateId, nationalityId, LIBERATION_RULE);
}

// { lost, lostCityIds } - lost su samo gradovi koje drzava trenutno ne drzi.
async function loadUprisingLosses(simulationId, stateId) {
  const all = await listCitiesLostToUprisings(simulationId, stateId);
  return {
    lost: all.filter((city) => city.holderId !== Number(stateId)),
    lostCityIds: all.map((city) => city.cityId)
  };
}

// Dopunjava bias: gradovi sa prednoscu u ratu i ukidanje zastite drzave koja drzi izgubljenu teritoriju.
async function applyUprisingPriorities(simulationId, stateId, bias, lost) {
  bias.reclaimCityIds = new Set(lost.map((city) => city.cityId));
  bias.priorityCityIds = new Set([...bias.reclaimCityIds, ...(await listLiberationCityIds(simulationId, stateId))]);
  lost.forEach((city) => {
    bias.avoidAggressionIds.delete(city.holderId);
    if (city.holderConfederationId !== null) bias.avoidAggressionIds.delete(city.holderConfederationId);
  });
  return bias;
}

export { applyUprisingPriorities, loadUprisingLosses, withReclaimGoal };
