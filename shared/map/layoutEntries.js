function layoutKey(stateIndex, memberIndex = null) {
  return memberIndex === null ? `s${stateIndex}` : `s${stateIndex}m${memberIndex}`;
}

// Teritorijalni nosioci iz nacrta simulacije: obicne drzave i clanice
// konfederacija (konfederacija sama nema teritoriju).
function buildLayoutEntries(states) {
  const entries = [];
  states.forEach((state, stateIndex) => {
    if (state.type === 'confederation') {
      (state.memberStates ?? []).forEach((member, memberIndex) => {
        entries.push({
          key: layoutKey(stateIndex, memberIndex),
          km2: Math.max(0, Number(member.territoryKm2) || 0),
          groupKey: layoutKey(stateIndex),
          name: member.name,
          stateIndex,
          memberIndex
        });
      });
      return;
    }
    entries.push({
      key: layoutKey(stateIndex),
      km2: Math.max(0, Number(state.territoryKm2) || 0),
      groupKey: null,
      name: state.name,
      stateIndex,
      memberIndex: null
    });
  });
  return entries;
}

function memberLayoutKey(memberIndex) {
  return `m${memberIndex}`;
}

function subdivisionSeed(seed, stateId) {
  return `${seed}:split:${stateId}`;
}

export { buildLayoutEntries, layoutKey, memberLayoutKey, subdivisionSeed };
