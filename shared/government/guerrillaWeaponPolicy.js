// Naoruzanje gerile (REQ-SW-764, Issue #113): bez teritorije nema aerodroma, garaza ni kasarni za teske sisteme,
// pa vlada u egzilu kupuje samo puske, a prva jedinica nastaje i od malog broja pusaka.
const GUERRILLA_BLOCKED_CATEGORIES = Object.freeze(['armored_vehicles', 'artillery', 'pvo', 'tanks', 'helicopters', 'aircraft']);
const GUERRILLA_MIN_RIFLES = 100;
// Poslije ustanka pravila gerile vaze dok rat traje i dok drzava nema bar ovoliko jedinica; onda pocinje prava vojska.
const INSURGENT_MIN_UNITS = 3;

function usesGuerrillaWeapons({ exile, uprisingWarActive, unitCount }) {
  return Boolean(exile) || (Boolean(uprisingWarActive) && (Number(unitCount) || 0) < INSURGENT_MIN_UNITS);
}

// room: ogranicenje KF ({ kategorija: komada }) ili null.
function restrictGuerrillaWeaponRoom(room) {
  return { ...(room ?? {}), ...Object.fromEntries(GUERRILLA_BLOCKED_CATEGORIES.map((category) => [category, 0])) };
}

// Gerila ne ceka punu jedinicu: prva nastaje cim u Rezervi ima GUERRILLA_MIN_RIFLES pusaka.
function adaptGuerrillaRecruit(params) {
  return { ...params, newUnitMinRifles: Math.min(params.newUnitMinRifles, GUERRILLA_MIN_RIFLES) };
}

export {
  GUERRILLA_BLOCKED_CATEGORIES, GUERRILLA_MIN_RIFLES, INSURGENT_MIN_UNITS, usesGuerrillaWeapons, adaptGuerrillaRecruit, restrictGuerrillaWeaponRoom
};
