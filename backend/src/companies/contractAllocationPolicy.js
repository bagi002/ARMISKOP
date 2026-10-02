// Djelimicna kontraponuda cuva GM odnos raspodele, uz cjelobrojne kolicine.
function scaleHoldingDistribution(distribution, quantity) {
  if (!Array.isArray(distribution)) return distribution;
  const total = distribution.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  if (total <= 0 || total === quantity) return distribution;
  const scaled = distribution.map((item, index) => {
    const exact = Number(item.quantity || 0) / total * quantity;
    return { groupId: item.groupId, quantity: Math.floor(exact), remainder: exact - Math.floor(exact), index };
  });
  const rest = quantity - scaled.reduce((sum, item) => sum + item.quantity, 0);
  [...scaled].sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, rest).forEach((item) => { item.quantity += 1; });
  return scaled.map(({ groupId, quantity: count }) => ({ groupId, quantity: count }));
}

export { scaleHoldingDistribution };
