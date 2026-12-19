// Ujedinjenje drzava (REQ-SW-643): predlagac je domacin, primalac se spaja u njega.
const UNIFICATION_MIN_RELATION = 60;
const UNIFICATION_OFFER_TURNS = 2;

// host / absorbed: { id, isUnEntity, isConfederation, confederationId, nationalityId, inWar, territoryKm2 }
function resolveUnificationBlocker({ host, absorbed, relation, atWar }) {
  if (!host || !absorbed || host.isUnEntity || absorbed.isUnEntity) return 'Obje strane moraju biti postojeće države.';
  if (host.id === absorbed.id) return 'Država se ne može ujediniti sama sa sobom.';
  if (host.isConfederation || absorbed.isConfederation) return 'Konfederacija se ne može ujediniti sa drugom državom.';
  if (host.confederationId || absorbed.confederationId) {
    return 'Članica konfederacije mora prvo steći nezavisnost prije ujedinjenja.';
  }
  if (!host.nationalityId || host.nationalityId !== absorbed.nationalityId) return 'Države nemaju istu titularnu nacionalnost.';
  if (atWar) return 'Države ratuju jedna protiv druge.';
  if (absorbed.inWar) return 'Država koja se pripaja mora prvo završiti svoje ratove.';
  if (!(host.territoryKm2 > 0)) return 'Domaćin mora imati teritoriju.';
  if (!(Number(relation) >= UNIFICATION_MIN_RELATION)) return `Odnos mora biti najmanje +${UNIFICATION_MIN_RELATION} (sada ${Math.round(Number(relation) || 0)}).`;
  return null;
}

// AI pristaje da se utopi samo u drzavu koja nije slabija: vojska, a bez obje vojske teritorija.
// favorUnification (REQ-SW-686): blagi prag (80%) kad nacionalni cilj tezi ujedinjenju.
function decideUnificationOffer({ blocker, hostPoints, ownPoints, hostTerritory, ownTerritory, favorUnification = false }) {
  if (blocker) return { accept: false, reason: blocker };
  const withoutArmies = !(hostPoints > 0) && !(ownPoints > 0);
  const strongEnough = withoutArmies ? hostTerritory >= ownTerritory : hostPoints >= ownPoints;
  if (strongEnough) {
    return { accept: true, reason: 'ista nacionalnost, dobar odnos i domacin nije slabiji' };
  }
  if (favorUnification) {
    const softEnough = withoutArmies
      ? hostTerritory >= ownTerritory * 0.8
      : hostPoints >= ownPoints * 0.8;
    if (softEnough) {
      return { accept: true, reason: 'nacionalni cilj ujedinjenja: domacin je dovoljno blizu snage' };
    }
  }
  return { accept: false, reason: 'domacin je slabiji od nas' };
}

// Udjeli vojnih budzeta posle spajanja se vagaju teritorijom, da zbir ne predje 100%.
function scaleMergedArmyShares(shares, ownWeight, otherWeight) {
  const total = ownWeight + otherWeight;
  return shares.map((entry) => ({ ...entry, percent: total > 0 ? Math.floor((entry.percent * ownWeight) / total) : 0 }));
}

// Ko vodi ujedinjenu drzavu (REQ-SW-695): igrac pripajane preuzima AI domacina;
// ako domacin vec ima (drugog) igraca, on ostaje vlasnik.
function resolveUnificationPlayerControl({ hostPlayerId = null, absorbedPlayerId = null } = {}) {
  const host = hostPlayerId == null ? null : Number(hostPlayerId);
  const absorbed = absorbedPlayerId == null ? null : Number(absorbedPlayerId);
  if (absorbed != null && (host == null || host === absorbed)) {
    return {
      hostPlayerId: absorbed,
      clearHostAi: true,
      reason: host == null ? 'player_joins_ai_host' : 'same_player'
    };
  }
  return {
    hostPlayerId: host,
    clearHostAi: false,
    reason: host != null ? 'host_player_keeps' : 'both_ai'
  };
}

export {
  UNIFICATION_MIN_RELATION,
  UNIFICATION_OFFER_TURNS,
  decideUnificationOffer,
  resolveUnificationBlocker,
  resolveUnificationPlayerControl,
  scaleMergedArmyShares
};
