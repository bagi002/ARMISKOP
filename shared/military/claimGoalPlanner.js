// Teritorijalne pretenzije u ratu (REQ-SW-711): gradove iz nacionalnog cilja (control_cities / form_state)
// koje drzi neprijatelj protiv kog vojska napada, vojska prvo pokusava da zauzme (capture_cities ispred attack_state).

function toIdSet(ids) {
  return new Set([...(ids ?? [])].map(Number).filter((id) => Number.isInteger(id) && id > 0));
}

// Id-jevi trazenih gradova koje drzi enemyId, sortirani radi stabilnog poredjenja ciljeva.
function claimedCityIdsHeldBy(world, claimIds, enemyId) {
  const claims = toIdSet(claimIds);
  if (!claims.size) return [];
  return world.cities
    .filter((city) => claims.has(Number(city.id)) && Number(city.holderStateId) === Number(enemyId))
    .map((city) => Number(city.id))
    .sort((left, right) => left - right);
}

// Ubacuje capture_cities ispred svakog napada na drzavu koja drzi trazene gradove.
function withClaimCaptures(world, goals, claimIds) {
  if (!toIdSet(claimIds).size) return goals;
  return goals.flatMap((goal) => {
    if (goal.kind !== 'attack_state') return [goal];
    const cityIds = claimedCityIdsHeldBy(world, claimIds, goal.params?.targetStateId);
    return cityIds.length ? [{ kind: 'capture_cities', params: { cityIds } }, goal] : [goal];
  });
}

// Drzava mete drzi bar jedan grad na koji imamo pretenziju (povod za rat, REQ-SW-711).
function holdsClaimedCity(world, claimIds, targetId) {
  return claimedCityIdsHeldBy(world, claimIds, targetId).length > 0;
}

export { claimedCityIdsHeldBy, holdsClaimedCity, withClaimCaptures };
