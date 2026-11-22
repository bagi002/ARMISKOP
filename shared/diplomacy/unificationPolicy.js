// Ujedinjenje drzava (REQ-SW-643): predlagac je domacin, primalac se spaja u njega.
const UNIFICATION_MIN_RELATION = 60;
const UNIFICATION_OFFER_TURNS = 2;

// host / absorbed: { id, isUnEntity, isConfederation, confederationId, nationalityId, inWar, territoryKm2 }
function resolveUnificationBlocker({ host, absorbed, relation, atWar }) {
  if (!host || !absorbed || host.isUnEntity || absorbed.isUnEntity) return 'Obje strane moraju biti postojece drzave.';
  if (host.id === absorbed.id) return 'Drzava se ne moze ujediniti sama sa sobom.';
  if (host.isConfederation || absorbed.isConfederation) return 'Konfederacija se ne moze ujediniti sa drugom drzavom.';
  if (host.confederationId || absorbed.confederationId) {
    return 'Clanica konfederacije mora prvo steci nezavisnost prije ujedinjenja.';
  }
  if (!host.nationalityId || host.nationalityId !== absorbed.nationalityId) return 'Drzave nemaju istu titularnu nacionalnost.';
  if (atWar) return 'Drzave ratuju jedna protiv druge.';
  if (absorbed.inWar) return 'Drzava koja se pripaja mora prvo zavrsiti svoje ratove.';
  if (!(host.territoryKm2 > 0)) return 'Domacin mora imati teritoriju.';
  if (!(Number(relation) >= UNIFICATION_MIN_RELATION)) return `Odnos mora biti najmanje +${UNIFICATION_MIN_RELATION} (sada ${Math.round(Number(relation) || 0)}).`;
  return null;
}

// AI pristaje da se utopi samo u drzavu koja nije slabija: vojska, a bez obje vojske teritorija.
function decideUnificationOffer({ blocker, hostPoints, ownPoints, hostTerritory, ownTerritory }) {
  if (blocker) return { accept: false, reason: blocker };
  const withoutArmies = !(hostPoints > 0) && !(ownPoints > 0);
  const strongEnough = withoutArmies ? hostTerritory >= ownTerritory : hostPoints >= ownPoints;
  return strongEnough
    ? { accept: true, reason: 'ista nacionalnost, dobar odnos i domacin nije slabiji' }
    : { accept: false, reason: 'domacin je slabiji od nas' };
}

// Udjeli vojnih budzeta posle spajanja se vagaju teritorijom, da zbir ne predje 100%.
function scaleMergedArmyShares(shares, ownWeight, otherWeight) {
  const total = ownWeight + otherWeight;
  return shares.map((entry) => ({ ...entry, percent: total > 0 ? Math.floor((entry.percent * ownWeight) / total) : 0 }));
}

export { UNIFICATION_MIN_RELATION, UNIFICATION_OFFER_TURNS, decideUnificationOffer, resolveUnificationBlocker, scaleMergedArmyShares };
