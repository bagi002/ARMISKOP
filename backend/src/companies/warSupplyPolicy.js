// Hitno naoruzavanje (REQ-SW-774): drzava u ratu sa manje od ovoliko pusaka ima prednost u proizvodnji do te kolicine.
const WAR_SUPPLY_MIN_RIFLES = 1000;
const OPEN_BATCH_STATUSES = new Set(['pending', 'ready']);

// contracts: ugovori za puske [{ stateId, batches: [{ id, quantity, dueTurn, status }] }]; riflesByState: Map drzava u ratu -> puske.
function selectUrgentBatches(contracts, riflesByState) {
  const urgent = new Set();
  for (const [stateId, rifles] of riflesByState) {
    let supplied = rifles;
    const batches = contracts.filter((contract) => contract.stateId === stateId)
      .flatMap((contract) => contract.batches.filter((batch) => OPEN_BATCH_STATUSES.has(batch.status)))
      .sort((left, right) => left.dueTurn - right.dueTurn || left.id - right.id);
    for (const batch of batches) {
      if (supplied >= WAR_SUPPLY_MIN_RIFLES) break;
      urgent.add(batch.id);
      supplied += batch.quantity;
    }
  }
  return urgent;
}

export { WAR_SUPPLY_MIN_RIFLES, selectUrgentBatches };
