// Predaja teritorije koju konfederacija direktno drzi njenim clanicama (REQ-SW-772): ciste funkcije.
// region: { officialStateId, ownerAtWar, composition: Map(nacionalnost -> stanovnika), borders: Map(clanica -> granicnih celija) }
// members: [{ stateId, nationalityId }]
function pickBest(members, scoreOf) {
  return [...members].sort((left, right) => scoreOf(right) - scoreOf(left) || left.stateId - right.stateId)[0] ?? null;
}

function resolveLargestNationality(composition) {
  let best = null;
  composition.forEach((population, nationalityId) => {
    if (population > 0 && (!best || population > best.population)) best = { nationalityId: Number(nationalityId), population };
  });
  return best?.nationalityId ?? null;
}

// Vraca { stateId, reason } ili null dok konfederacija jos drzi teritoriju.
function resolveFederalHandover(region, members) {
  const official = members.find((member) => member.stateId === Number(region.officialStateId));
  if (official) return { stateId: official.stateId, reason: 'official_owner' };

  const borderOf = (member) => Number(region.borders?.get(member.stateId) ?? 0);
  const largest = resolveLargestNationality(region.composition);
  const kin = pickBest(members.filter((member) => largest !== null && member.nationalityId === largest), borderOf);
  if (kin) return { stateId: kin.stateId, reason: 'majority_nation' };

  // Tudja nacija: do kraja rata sa vlasnikom teritorija ostaje federalna, pa o njoj odlucuje mir.
  if (region.ownerAtWar) return null;
  const populationOf = (member) => Number(region.composition.get(member.nationalityId) ?? 0);
  const highest = Math.max(...members.map(populationOf), 0);
  const closest = pickBest(members.filter((member) => populationOf(member) === highest), borderOf);
  return closest ? { stateId: closest.stateId, reason: 'largest_share' } : null;
}

export { resolveFederalHandover, resolveLargestNationality };
