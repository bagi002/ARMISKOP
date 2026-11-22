// Trake "Stize" i "Placa se" na Pregledu (REQ-SW-622): segmenti po kategoriji (najveci prvi), sirina trake
// srazmerna vecem od dva toka, da se odmah vidi koji je veci.
function toBar(items, total, max) {
  const segments = (items ?? []).filter((item) => Number(item.amount) > 0)
    .map((item) => ({ key: item.key, label: item.label, amount: Number(item.amount) }))
    .sort((left, right) => right.amount - left.amount);
  const amount = Number(total) || 0;
  return { total: amount, width: max > 0 && amount > 0 ? Math.max(2, Math.round((amount / max) * 100)) : 0, segments };
}

function buildSettlementBars(record) {
  const inflow = Number(record?.incomeForecast?.total ?? 0);
  const outflow = Number(record?.obligations?.total ?? 0);
  const max = Math.max(inflow, outflow);
  return {
    inflow: toBar(record?.incomeForecast?.items, inflow, max),
    outflow: toBar(record?.obligations?.items, outflow, max)
  };
}

export { buildSettlementBars };
