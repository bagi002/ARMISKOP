import { PLANNING_HORIZON_TURNS } from './companyConstants.js';

// Nestasica kategorije na celom trzistu (REQ-SW-226): slobodno isporucivo u horizontu prema traznji.
const MIN_DEMAND_UNITS = 4;
const SHORTAGE_COVER_TURNS = PLANNING_HORIZON_TURNS / 2;
const SEVERE_COVER_TURNS = 4;

// Modeli jedne firme dele linije, pa se slobodna proizvodnja firme broji jednom (najveca po modelu), zaliha zbirno.
function resolveDeliverableUnits(products) {
  const byCompany = new Map();
  for (const product of products.filter((entry) => entry.available)) {
    const entry = byCompany.get(product.companyId) ?? { stock: 0, producible: 0 };
    entry.stock += Math.max(0, Number(product.freeStock || 0));
    entry.producible = Math.max(entry.producible, Math.max(0, Number(product.producibleUnits || 0)));
    byCompany.set(product.companyId, entry);
  }
  return [...byCompany.values()].reduce((sum, entry) => sum + entry.stock + entry.producible, 0);
}

// Isti kupac moze pitati vise firmi u istom potezu; broji se njegov najveci manjak, ne zbir upita.
function resolveUnmetDemand(signals, productIds, fromTurn) {
  const grouped = new Map();
  for (const signal of signals) {
    if (!productIds.has(signal.productId) || signal.turn < fromTurn) continue;
    const key = `${signal.stateId}:${signal.turn}`;
    grouped.set(key, Math.max(grouped.get(key) ?? 0, Number(signal.shortfall || 0)));
  }
  return [...grouped.values()].reduce((sum, value) => sum + value, 0);
}

function resolveMarketShortage({ deliverableUnits, ordersLast4, unmetDemand4 }) {
  const demand4 = Math.max(0, Number(ordersLast4 || 0)) + Math.max(0, Number(unmetDemand4 || 0));
  const demandPerTurn = demand4 / 4;
  const coverTurns = demandPerTurn > 0 ? Number(deliverableUnits) / demandPerTurn : Infinity;
  const shortage = demand4 >= MIN_DEMAND_UNITS && coverTurns < SHORTAGE_COVER_TURNS;
  return {
    deliverableUnits: Math.round(Number(deliverableUnits)),
    demand4: Math.round(demand4),
    coverTurns: Number.isFinite(coverTurns) ? Number(coverTurns.toFixed(1)) : null,
    shortage,
    severe: shortage && coverTurns < SEVERE_COVER_TURNS
  };
}

export { resolveDeliverableUnits, resolveMarketShortage, resolveUnmetDemand };
