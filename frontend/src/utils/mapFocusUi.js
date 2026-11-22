// Mapa za igraca (REQ-SW-616): centriranje na moju drzavu, legenda sa mojim drzavama na vrhu i opis bitke
// pri prelazu misem. Tudje jedinice skriva magla rata (shared/map/fogOfWar.js).

function toIdSet(ownIds) {
  return new Set([...(ownIds ?? [])].map(Number));
}

// Kljucevi prikaza mojih drzava: u prikazu konfederacija clanica se crta bojom svoje konfederacije.
function resolveMineKeys(states, ownIds, mode = 'states') {
  const own = toIdSet(ownIds);
  const keys = new Set();
  for (const state of states ?? []) {
    if (!own.has(Number(state.id))) continue;
    const confederationId = state.confederationId ?? null;
    keys.add(String(mode === 'confederations' && confederationId !== null ? confederationId : state.id));
  }
  return keys;
}

// Tacka za "Moja drzava": glavni grad prve moje drzave (ili clanice), pa natpis drzave na mapi.
function resolveHomeFocus({ states, ownIds, cityMarkers, labels }) {
  const own = toIdSet(ownIds);
  const ordered = (states ?? []).filter((state) => own.has(Number(state.id)));
  for (const state of ordered) {
    const memberIds = new Set((states ?? []).filter((item) => String(item.confederationId) === String(state.id)).map((item) => Number(item.id)));
    const cities = (cityMarkers ?? []).filter((city) => Number(city.stateId) === Number(state.id) || memberIds.has(Number(city.stateId)));
    const capital = cities.find((city) => city.isCapital) ?? cities[0];
    if (capital) return { key: `home-${state.id}`, x: capital.x, y: capital.y, zoomRatio: 2 };
    const label = labels?.[String(state.id)];
    if (label) return { key: `home-${state.id}`, x: label.x, y: label.y, zoomRatio: 2 };
  }
  return null;
}

// Moje drzave prve (oznaka isMine), ostale zadrzavaju redoslijed.
function orderLegendMineFirst(entries, mineKeys) {
  const marked = (entries ?? []).map((entry) => ({ ...entry, isMine: mineKeys?.has(entry.key) ?? false }));
  return [...marked.filter((entry) => entry.isMine), ...marked.filter((entry) => !entry.isMine)];
}

function describeBattleHover(battle) {
  const sides = battle.attackerName && battle.defenderName ? ` · ${battle.attackerName} napada ${battle.defenderName}` : '';
  return `Bitka: ${battle.name}${sides}`;
}

export { describeBattleHover, orderLegendMineFirst, resolveHomeFocus, resolveMineKeys };
