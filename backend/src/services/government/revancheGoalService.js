import { resolveUprisingThreshold } from '../../../../shared/government/index.js';
import { listHeldKinCityIds, listRevanchePairs } from '../../repositories/government/revancheRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';

// Revansizam poslije mira u ratu nastalom ustankom (REQ-SW-804). Cilj se izvodi iz evidencije ustanaka,
// pa vazi i za ranije zavrsene ratove i ne trazi upis u bazu.
const LABELS = Object.freeze({
  rebel: 'Oslobadjanje sunarodnika u drzavi od koje smo se otcijepili',
  target: 'Povratak teritorije koju drzi ustanicka drzava'
});

// Ustanici: gradovi mete sa udjelom nase nacije bar na pragu ustanka (sa redom i mirom mete, REQ-SW-308).
async function rebelCityIds(simulationId, pair, nationalities) {
  const nationalityId = nationalities.get(pair.rebelId);
  if (nationalityId === undefined || nationalityId === null) return [];
  const threshold = resolveUprisingThreshold(await loadStateGovernmentBonuses(pair.targetId));
  return listHeldKinCityIds(simulationId, pair.targetId, nationalityId, threshold);
}

// [{ role, counterpartId, counterpartConfederationId, cityIds }] - samo neispunjeni ciljevi (bar jedan grad).
async function loadRevancheClaims(simulationId, stateId) {
  const pairs = await listRevanchePairs(simulationId, Number(stateId));
  if (!pairs.length) return [];
  const nationalities = await loadStateNationalityMap(simulationId);
  const claims = [];
  for (const pair of pairs) {
    const rebel = pair.rebelId === Number(stateId);
    const cityIds = rebel
      ? await rebelCityIds(simulationId, pair, nationalities)
      : await listHeldKinCityIds(simulationId, pair.rebelId, null, 0);
    if (!cityIds.length) continue;
    claims.push({
      role: rebel ? 'rebel' : 'target',
      counterpartId: rebel ? pair.targetId : pair.rebelId,
      counterpartConfederationId: rebel ? pair.targetConfederationId : pair.rebelConfederationId,
      cityIds
    });
  }
  return claims;
}

// Ciljevi revansizma idu na vrh liste, ostali se pomjeraju (kao povratak teritorije, REQ-SW-770).
function withRevancheGoals(goals, stateId, claims) {
  if (!claims.length) return goals;
  const revanche = claims.map((claim, index) => ({
    id: `revanche-${stateId}-${claim.counterpartId}`, stateId, kind: 'control_cities', label: LABELS[claim.role],
    priority: index + 1, params: { cityIds: claim.cityIds, counterpartStateId: claim.counterpartId }, status: 'active'
  }));
  return [...revanche, ...goals.map((goal) => ({ ...goal, priority: goal.priority + claims.length }))];
}

// Bias: protivnici iz ustanka bez zastite drugih ciljeva, a njihovi trazeni gradovi imaju prednost u ratu.
function applyRevanchePriorities(bias, claims) {
  bias.revancheStateIds = new Set(claims.map((claim) => claim.counterpartId));
  bias.priorityCityIds = new Set([...(bias.priorityCityIds ?? []), ...claims.flatMap((claim) => claim.cityIds)]);
  claims.forEach((claim) => {
    bias.avoidAggressionIds.delete(claim.counterpartId);
    if (claim.counterpartConfederationId !== null) bias.avoidAggressionIds.delete(claim.counterpartConfederationId);
  });
  return bias;
}

export { applyRevanchePriorities, loadRevancheClaims, withRevancheGoals };
