// Okupacije, oslobodjenja, premestanje prestonice i pragovi stanovnistva gradova za hroniku (REQ-SW-239, REQ-SW-274).
const CITY_THRESHOLDS = [25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000];

// Okupirani/oslobodjeni gradovi se spajaju u jednu vest po drzavi koja ih je zauzela/oslobodila.
function groupCities(entries) {
  const groups = new Map();
  entries.forEach(({ ownerId, otherId, city }) => {
    const key = `${ownerId}:${otherId}`;
    if (!groups.has(key)) groups.set(key, { ownerId, otherId, cities: [] });
    groups.get(key).cities.push(city);
  });
  return [...groups.values()];
}

function cityEvents(groups, type, snapshot, turnNumber) {
  return groups.map(({ ownerId, otherId, cities }) => ({
    key: `${type}:${ownerId}:${otherId}:${turnNumber}`,
    type,
    category: 'war',
    importance: 60 + (cities.some((city) => city.isCapital) ? 20 : 0),
    payload: {
      state: { id: Number(ownerId), name: snapshot.stateNames[ownerId] ?? '' },
      other: { id: Number(otherId), name: snapshot.stateNames[otherId] ?? '' },
      cities
    }
  }));
}

function detectOccupations(prev, next, turnNumber) {
  const occupied = [];
  const liberated = [];
  Object.entries(next.cities).forEach(([id, city]) => {
    const before = prev.cities[id];
    if (!before) return;
    const ref = { id: Number(id), name: city.name, isCapital: city.isCapital };
    if (!before.occupiedFromStateId && city.occupiedFromStateId) {
      occupied.push({ ownerId: city.stateId, otherId: city.occupiedFromStateId, city: ref });
    } else if (before.occupiedFromStateId && !city.occupiedFromStateId) {
      liberated.push({ ownerId: city.stateId, otherId: before.stateId, city: ref });
    }
  });
  return [
    ...cityEvents(groupCities(occupied), 'city_occupied', next, turnNumber),
    ...cityEvents(groupCities(liberated), 'city_liberated', next, turnNumber)
  ];
}

function detectCapitalMoves(prev, next, turnNumber) {
  return Object.entries(next.states)
    .filter(([id, state]) => {
      const before = prev.states[id];
      return before?.capitalCityId && state.capitalCityId && String(before.capitalCityId) !== String(state.capitalCityId);
    })
    .map(([id, state]) => ({
      key: `capital_moved:${id}:${turnNumber}`,
      type: 'capital_moved',
      category: 'politics',
      importance: 55,
      payload: {
        state: { id: Number(id), name: state.name },
        from: { id: Number(prev.states[id].capitalCityId), name: prev.cities[prev.states[id].capitalCityId]?.name ?? '' },
        to: { id: Number(state.capitalCityId), name: next.cities[state.capitalCityId]?.name ?? '' }
      }
    }));
}

function detectCityMilestones(prev, next, turnNumber) {
  return Object.entries(next.cities).flatMap(([id, city]) => {
    const before = Number(prev.cities[id]?.population);
    const after = Number(city.population);
    if (!Number.isFinite(before) || before === after) return [];
    const low = Math.min(before, after);
    const high = Math.max(before, after);
    const threshold = CITY_THRESHOLDS.filter((value) => low < value && high >= value).pop();
    if (!threshold) return [];
    return [{
      key: `city_milestone:${id}:${turnNumber}`,
      type: 'city_milestone',
      category: 'economy',
      importance: 25 + (threshold >= 500000 ? 10 : 0),
      payload: {
        city: { id: Number(id), name: city.name },
        state: { id: Number(city.stateId), name: next.stateNames[city.stateId] ?? '' },
        threshold, direction: after > before ? 'up' : 'down', previous: before, value: after
      }
    }];
  });
}

function detectCityChanges(prev, next, turnNumber) {
  if (!prev.cities || !next.cities) return [];
  return [
    ...detectOccupations(prev, next, turnNumber),
    ...detectCapitalMoves(prev, next, turnNumber),
    ...detectCityMilestones(prev, next, turnNumber)
  ];
}

export { detectCityChanges };
