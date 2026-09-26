// Deli ceo broj total srazmerno tezinama tako da zbir delova bude tacno total.
// Nerešeno kod ostataka odlucuje manji indeks, pa je raspodela deterministicka.
function allocateLargestRemainder(total, weights) {
  const safeTotal = Math.max(0, Math.round(Number(total) || 0));
  const safeWeights = weights.map((weight) => (Number.isFinite(weight) && weight > 0 ? weight : 0));
  const weightSum = safeWeights.reduce((sum, weight) => sum + weight, 0);
  if (safeWeights.length === 0) return [];
  if (weightSum <= 0) return safeWeights.map(() => 0);

  const exact = safeWeights.map((weight) => (safeTotal * weight) / weightSum);
  const parts = exact.map((value) => Math.floor(value));
  let remaining = safeTotal - parts.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((left, right) => right.remainder - left.remainder || left.index - right.index);

  for (let position = 0; remaining > 0; position = (position + 1) % order.length) {
    parts[order[position].index] += 1;
    remaining -= 1;
  }

  return parts;
}

export { allocateLargestRemainder };
