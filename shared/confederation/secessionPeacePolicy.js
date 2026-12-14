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
  if (!principals.includes(Number(fromId)) || !principals.includes(Number(toId)) || Number(fromId) === Number(toId)) return { allowed: false, reason: 'o miru odlucuju samo konfederacija i republika koja se otcijepila' };
  return { allowed: true, reason: null };
}

const SECESSION_OUTCOMES = Object.freeze({
  reintegration: 'Povratak republike u konfederaciju',
  independence: 'Priznanje nezavisnosti republike'
});

const SECESSION_BORDER_CLAUSES = new Set([
  'territory_transfer', 'territory_restoration', 'state_restoration',
  'confederation_withdrawal', 'confederation_territory_assign'
]);

function outcomeForWinner(crisis, stateId) {
  return Number(stateId) === crisis.confederationStateId ? 'reintegration' : 'independence';
}

// Poslije povratka mirom republika ovoliko poteza ne moze ponovo proglasiti nezavisnost (Issue #129).
const REINTEGRATION_PEACE_TURNS = 12;

export { REINTEGRATION_PEACE_TURNS, SECESSION_BORDER_CLAUSES, SECESSION_OUTCOMES, outcomeForWinner, resolveSecessionPeace };
