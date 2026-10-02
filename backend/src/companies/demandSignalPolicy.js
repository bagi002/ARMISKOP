// Cetiri poteza memorije, 25% tezine neobavezujucih upita. Ne mijenja prognozu stvarne prodaje.
function summarizeDemandSignals(signals, product, turn) {
  const grouped = new Map();
  for (const signal of signals) {
    if (signal.productId !== product.id || signal.turn <= turn - 4 || signal.turn > turn) continue;
    const key = `${signal.stateId}:${signal.turn}`;
    grouped.set(key, Math.max(grouped.get(key) ?? 0, signal.shortfall));
  }
  const unmetDemand4 = [...grouped.values()].reduce((sum, value) => sum + value, 0);
  const cap = Math.max(1, Number(product.unitsPerTurn || 0), Number(product.forecast || 0));
  const demandBoost = Math.min(cap, unmetDemand4 * 0.25 / 4);
  return { unmetDemand4, demandSignalCount: grouped.size, demandBoost };
}

export { summarizeDemandSignals };
