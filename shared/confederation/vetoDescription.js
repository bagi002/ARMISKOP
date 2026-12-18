// Opis veta u ishodu glasanja (REQ-SW-897); odvojeno da politike glasanja ne zavise jedna od druge.
function describeVetoedBy(tally) {
  return tally?.vetoedBy?.length ? `veto republike ${tally.vetoedBy.map((entry) => entry.name ?? `#${entry.stateId}`).join(', ')}` : '';
}

export { describeVetoedBy };
