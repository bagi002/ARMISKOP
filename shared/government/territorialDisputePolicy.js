// Sporni gradovi dvije ustanicke drzave iz iste maticne drzave (REQ-SW-928, REQ-SW-929, Issue #415).
// Brojke cekaju potvrdu vlasnika.
const TERRITORIAL_DISPUTE = Object.freeze({
  label: 'Sporni gradovi sa drugom ustanickom drzavom',
  // Grad je sporan kada nacija druge drzave cini bar petinu stanovnika. Prag ustanka (35%) trazi skoro vecinu.
  minShare: 0.2,
  // Odnos pada po spornom gradu svakog poteza, najvise do maxRelationPerTurn.
  relationPerCity: -2,
  maxRelationPerTurn: -4,
  casusBelli: 'sporni gradovi ustanickih drzava'
});

function disputeRelationDelta(cityCount) {
  if (!(cityCount > 0)) return 0;
  return Math.max(TERRITORIAL_DISPUTE.maxRelationPerTurn, TERRITORIAL_DISPUTE.relationPerCity * cityCount);
}

function opponentsOf(wars, stateId) {
  const result = new Set();
  wars.forEach(({ sides }) => {
    if (sides.A.includes(stateId)) sides.B.forEach((id) => result.add(id));
    if (sides.B.includes(stateId)) sides.A.forEach((id) => result.add(id));
  });
  return result;
}

// Zajednicki neprijatelj u aktivnom ratu odlaze spor; wars iz listActiveWarSides.
function sharesActiveEnemy(wars, left, right) {
  const other = opponentsOf(wars, right);
  return [...opponentsOf(wars, left)].some((id) => id !== left && id !== right && other.has(id));
}

export { TERRITORIAL_DISPUTE, disputeRelationDelta, sharesActiveEnemy };
