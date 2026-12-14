// Ko pregovara o miru u ratu za nezavisnost (REQ-SW-763, Issue #112). Rat vode KF i republika koja se otcijepila:
// clanica KF ne moze separatnim mirom zavrsiti rat cijele KF, pa se ponuda salje samo glavnoj strani.
// crisis: { confederationStateId, republicStateId } ili null (obican rat); sides: { A: [id], B: [id] }.
function isPrincipalActive(sides, stateId) {
  return sides.A.includes(Number(stateId)) || sides.B.includes(Number(stateId));
}

// Vraca { allowed, reason }.
function resolveSecessionPeace({ crisis, memberIds = [], sides, fromId, toId }) {
  if (!crisis || !isPrincipalActive(sides, crisis.confederationStateId) || !isPrincipalActive(sides, crisis.republicStateId)) {
    return { allowed: true, reason: null };
  }
  const principals = [Number(crisis.confederationStateId), Number(crisis.republicStateId)];
  const members = new Set(memberIds.map(Number));
  if (members.has(Number(fromId)) && !principals.includes(Number(fromId))) {
    return { allowed: false, reason: 'o miru pregovara konfederacija, ne clanica' };
  }
  if (!principals.includes(Number(toId))) return { allowed: false, reason: 'o miru odlucuju samo konfederacija i republika koja se otcijepila' };
  return { allowed: true, reason: null };
}

export { resolveSecessionPeace };
