// Vojna moc u hronici: konfederacija je jedna vojna sila sa svojom vojskom i vojskama clanica (REQ-SW-468).
function compactArsenal(categories) {
  return Object.fromEntries(Object.entries(categories ?? {})
    .map(([category, bucket]) => [category, { quantity: Number(bucket.quantity) || 0, points: Math.round(Number(bucket.points) || 0) }]));
}

// Konfederacija ulazi samo sa vojnim podacima; ekonomske metrike ostaju po clanicama.
function confederationEntry(name, snapshot, armyCount) {
  return {
    name,
    isConfederation: true,
    budget: null,
    territory: null,
    population: null,
    armyPoints: snapshot.armyPoints,
    income: null,
    gdpPerCapita: null,
    knowledge: null,
    unemployment: null,
    capitalCityId: null,
    armyCount,
    arsenal: compactArsenal(snapshot.categories)
  };
}

// Clanice ne nose sopstvenu vojnu moc jer je vec uracunata u konfederaciju (nema dvostrukog brojanja).
function attachConfederationMilitary(states, stateSnapshots, rowsById, armyCounts) {
  stateSnapshots.forEach((snapshot) => {
    const row = rowsById.get(snapshot.stateId);
    if (!snapshot.isConfederation || !row || Number(row.is_un_entity) === 1) return;
    const memberIds = snapshot.memberIds ?? [];
    const armyCount = memberIds.reduce((sum, id) => sum + (armyCounts.get(id) ?? 0), armyCounts.get(snapshot.stateId) ?? 0);
    states[snapshot.stateId] = confederationEntry(row.name, snapshot, armyCount);
    memberIds.forEach((id) => {
      if (!states[id]) return;
      states[id].armyPoints = 0;
      states[id].armyCount = 0;
      states[id].arsenal = {};
    });
  });
  return Object.values(states).reduce((sum, state) => sum + (Number(state.armyPoints) || 0), 0);
}

export { attachConfederationMilitary, compactArsenal };
