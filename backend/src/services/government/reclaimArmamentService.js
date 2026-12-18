import { RECLAIM_ARMAMENT, resolveReclaimArmament } from '../../../../shared/government/index.js';
import { isConfederation, listFriendlyStateIds, loadCityOwnership } from '../../repositories/government/reclaimArmamentRepository.js';
import { loadRevancheClaims } from './revancheGoalService.js';
import { loadUprisingLosses } from './uprisingGoalService.js';

// Cilj jacanja vojske (REQ-SW-926): gradovi izgubljeni u ustanku, gradovi ustanicke drzave poslije mira i
// zvanicni gradovi pod okupacijom. Izvodi se iz evidencije; vojni budzet konfederacije se ne mijenja.
async function loadReclaimArmament(simulationId, stateId, known = null) {
  if (await isConfederation(simulationId, stateId)) return null;
  const own = Number(stateId);
  const lost = known?.lost ?? (await loadUprisingLosses(simulationId, own)).lost;
  const revanche = known?.revanche ?? await loadRevancheClaims(simulationId, own);
  const ownership = await loadCityOwnership(simulationId);
  const wanted = new Set([
    ...lost.map((city) => city.cityId),
    ...revanche.filter((claim) => claim.role === 'target').flatMap((claim) => claim.cityIds),
    ...ownership.filter((city) => city.officialId === own).map((city) => city.cityId)
  ]);
  const friendly = await listFriendlyStateIds(simulationId, own);
  // Prijateljske i vlastite gradove ne racunamo: vojska ne jaca protiv saveznika ili svoje KF.
  const cities = ownership.filter((city) => wanted.has(city.cityId) && city.holderId !== null && !friendly.has(city.holderId));
  return resolveReclaimArmament({ cities, heldCount: ownership.filter((city) => city.holderId === own).length });
}

// Samo za prikaz: vrsta 'strengthen_army' nije u katalogu ciljeva scenarija, pa ne razvodnjava tezine ostalih.
function withArmamentGoal(goals, stateId, armament) {
  if (!armament) return goals;
  return [
    {
      id: `armament-${stateId}`, stateId, kind: 'strengthen_army', label: RECLAIM_ARMAMENT.label,
      priority: 1, params: { cityIds: armament.cityIds }, status: 'active'
    },
    ...goals.map((goal) => ({ ...goal, priority: goal.priority + 1 }))
  ];
}

export { loadReclaimArmament, withArmamentGoal };
