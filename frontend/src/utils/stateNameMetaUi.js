// Prigušen red ispod imena države u tabeli država (REQ-SW-1317, Issue #749): pripadnost konfederaciji i ko vodi
// državu, kao tekst umjesto obojenih oznaka pored imena.

function memberWord(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'članice';
  return 'članica';
}

// Map(id konfederacije -> broj članica u spisku država).
function countConfederationMembers(states = []) {
  const counts = new Map();
  states.forEach((state) => {
    if (state.isConfederation || state.confederationId === null || state.confederationId === undefined || state.confederationId === '') return;
    const key = String(state.confederationId);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return counts;
}

function describeStateMeta(state, { memberCount = 0, isMine = false, owner = null, isAi = false } = {}) {
  const parts = [];
  if (state.isConfederation) parts.push(memberCount > 0 ? `Konfederacija · ${memberCount} ${memberWord(memberCount)}` : 'Konfederacija');
  else if (state.confederationId) parts.push(`Članica: ${state.confederationName ?? 'konfederacija'}`);
  if (isMine) parts.push('Tvoja država');
  else if (owner) parts.push(`Igrač ${owner.name}`);
  else if (isAi) parts.push('Vodi AI');
  return parts.join(' · ');
}

export { countConfederationMembers, describeStateMeta };
