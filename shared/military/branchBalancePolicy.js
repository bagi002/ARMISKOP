// Odnos rodova AI vojske (REQ-SW-765): prvo kopnena vojska, RV i PVO zadnji. Poeni su na nivou drzave:
// KoV : (RV + PVO) je bar 3:1, a bez 1000 poena KoV nema nijedne nove jedinice RV i PVO.
const LAND_PER_AIR_POINT = 3;
const MIN_LAND_POINTS = 1000;
// Redoslijed unutar RV i PVO kada vise kategorija dijeli isti prostor: avioni zadnji.
const AIR_CATEGORIES = Object.freeze(['pvo', 'helicopters', 'aircraft']);
const AIR_UNIT_TYPES = Object.freeze(['air_defense', 'helicopter', 'aviation']);
// Poeni jednog komada kada na marketu nema ponude (prosjek proizvoda).
const FALLBACK_POINTS = Object.freeze({ pvo: 37, helicopters: 37, aircraft: 72 });

const positive = (value) => Math.max(0, Number(value) || 0);

// balance: { land, air } poena drzave, ili null kada stanje nije ucitano (bez ogranicenja).
function canFormAirBranch(balance) {
  return !balance || positive(balance.land) >= MIN_LAND_POINTS;
}

// Poeni RV i PVO koje drzava jos smije da doda.
function resolveAirPointRoom(balance) {
  if (!balance) return Infinity;
  return canFormAirBranch(balance) ? Math.max(0, positive(balance.land) / LAND_PER_AIR_POINT - positive(balance.air)) : 0;
}

// Najjaci proizvod koji general moze kupiti, da i zamjenska ponuda ostane u odnosu 3:1.
function airPiecePoints(category, offers) {
  const offer = offers?.[category];
  const known = offer ? [offer, ...(offer.alternatives ?? [])].map((entry) => positive(entry.points)) : [];
  return Math.max(0, ...known) || FALLBACK_POINTS[category];
}

// Koliko komada kategorije staje u odnos; kopnene kategorije nemaju ogranicenje.
function resolveAirPieceRoom(army, category) {
  if (!AIR_CATEGORIES.includes(category)) return Infinity;
  const room = resolveAirPointRoom(army.branchPoints);
  return room === Infinity ? Infinity : Math.floor(room / airPiecePoints(category, army.offers));
}

// Manjak RV i PVO svodi na komade koji zajedno staju u odnos 3:1.
function capAirGaps(army, gaps) {
  let room = resolveAirPointRoom(army.branchPoints);
  if (room === Infinity) return gaps;
  const capped = { ...gaps };
  // Kategorija ciji je rod u planu ide prva, inace bi je popuna ostalih stalno preticala.
  const planned = new Set(army.forceUnits ?? []);
  const order = [...AIR_CATEGORIES].sort((left, right) => (
    Number(planned.has(AIR_UNIT_TYPES[AIR_CATEGORIES.indexOf(right)])) - Number(planned.has(AIR_UNIT_TYPES[AIR_CATEGORIES.indexOf(left)]))
  ));
  order.forEach((category) => {
    const points = airPiecePoints(category, army.offers);
    capped[category] = Math.min(positive(gaps[category]), Math.floor(room / points));
    room -= capped[category] * points;
  });
  return capped;
}

function describeBranchBalance(balance) {
  if (!balance) return '';
  const land = Math.round(positive(balance.land));
  const air = Math.round(positive(balance.air));
  if (!canFormAirBranch(balance)) return `RV i PVO čekaju: KoV ima ${land} od ${MIN_LAND_POINTS} poena.`;
  if (air > 0 && land < air * LAND_PER_AIR_POINT) return `RV i PVO čekaju: KoV ${land} prema ${air} poena (treba ${LAND_PER_AIR_POINT}:1).`;
  return '';
}

export {
  AIR_CATEGORIES, AIR_UNIT_TYPES, LAND_PER_AIR_POINT, MIN_LAND_POINTS, canFormAirBranch, capAirGaps, describeBranchBalance,
  resolveAirPieceRoom, resolveAirPointRoom
};
