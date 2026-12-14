// Predaja teritorije koju konfederacija direktno drzi njenim clanicama (REQ-SW-772, REQ-SW-807): ciste funkcije.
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
  // Osvojeno u ratu koji jos traje ne predaje se nikome; o tome odlucuje mir (REQ-SW-807).
  if (region.ownerAtWar) return null;

  const borderOf = (member) => Number(region.borders?.get(member.stateId) ?? 0);
  const largest = resolveLargestNationality(region.composition);
  const kin = pickBest(members.filter((member) => largest !== null && member.nationalityId === largest), borderOf);
  if (kin) return { stateId: kin.stateId, reason: 'majority_nation' };

  const populationOf = (member) => Number(region.composition.get(member.nationalityId) ?? 0);
  const highest = Math.max(...members.map(populationOf), 0);
  const closest = pickBest(members.filter((member) => populationOf(member) === highest), borderOf);
  return closest ? { stateId: closest.stateId, reason: 'largest_share' } : null;
}

// Svoja zvanicna teritorija se vraca odmah; sve ostalo je ponuda koju clanica prihvata ili odbija (REQ-SW-807).
const FEDERAL_TERRITORY_OFFER_KIND = 'federal_territory_offer';

function needsFederalOffer(target) {
  return target?.reason !== 'official_owner';
}

// AI clanica (koja nije u ratu sa konfederacijom) prihvata ako grad ima njen narod.
function acceptsFederalOffer(target, member, composition) {
  if (!target || !member) return false;
  if (target.reason === 'majority_nation') return true;
  return Number(composition?.get(member.nationalityId) ?? 0) > 0;
}

export {
  FEDERAL_TERRITORY_OFFER_KIND,
  acceptsFederalOffer,
  needsFederalOffer,
  resolveFederalHandover,
  resolveLargestNationality
};
