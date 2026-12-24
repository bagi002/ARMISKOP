// Prognoza traznje (plan 10.1-A, 6.10): EWMA po proizvodu, cenzurisani podatak i signali kategorije.
function round3(value) {
  return Number(Math.max(0, Number(value) || 0).toFixed(3));
}

// Rasprodatost ili nemogucnost prijema ugovora: posmatrana prodaja je donja granica, prognoza ne pada.
function updateDemandForecast(previous, observedOrders, alpha, { censored = false, blocked = false } = {}) {
  const prior = Number(previous || 0);
  const observed = Math.max(0, Number(observedOrders || 0));

  if (blocked) return round3(prior);
  if (censored && observed < prior) return round3(prior);

  const weight = Math.min(0.9, Math.max(0.05, Number(alpha) || 0.25));
  return round3((1 - weight) * prior + weight * observed);
}

// D_c = EWMA_c * (1 + suma beta_i * x_i); UN zatvoreni deo trzista je tvrdo umanjenje.
function resolveCategoryForecast(baseForecast, signals, weights) {
  const boost = Number(weights.war || 0) * Number(signals.war || 0) + Number(weights.budget || 0) * Number(signals.budget || 0);
  const openShare = 1 - Math.min(1, Math.max(0, Number(signals.closedShare || 0)));
  return round3(Number(baseForecast || 0) * Math.max(0, 1 + boost) * openShare);
}

function resolveStockCoverage(freeStock, forecast) {
  const demand = Number(forecast || 0);
  if (demand <= 0) return Number(freeStock) > 0 ? null : 0;
  return Number(freeStock || 0) / demand;
}

// Godisnji plan po modelu (plan 6.2): rast, zadrzavanje ili smanjenje od plana sa pocetka perioda.
function resolveAnnualPlan({ previousPlan, yearlyOrders, freeStock, forecast, soldOutTurns, utilization }) {
  const plan = Math.max(0, Number(previousPlan || 0));
  const orders = Math.max(0, Number(yearlyOrders || 0));
  const coverage = resolveStockCoverage(freeStock, forecast);

  if (plan <= 0) {
    return { plan: Math.round(Math.max(orders, Number(forecast || 0) * 4)), decision: 'novi plan' };
  }
  if ((orders >= plan * 1.1 && (coverage ?? 0) < 1) || (Number(soldOutTurns) >= 3 && Number(utilization) >= 0.85)) {
    return { plan: Math.round(Math.max(orders, plan * 1.25)), decision: 'povećanje plana' };
  }
  if (orders < plan * 0.3 && (coverage === null || coverage > 4)) {
    return { plan: Math.round(plan * 0.5), decision: 'smanjenje plana 50%' };
  }
  if (orders < plan * 0.7 && (coverage === null || coverage > 2)) {
    return { plan: Math.round(plan * 0.75), decision: 'smanjenje plana 25%' };
  }
  return { plan, decision: 'plan zadržan' };
}

// Traznja poteza iz ugovora (REQ-SW-192): kolicina ugovora rasporedjena na poteze od potpisa do poslednje serije.
// Aktivan ugovor: rok poslednje serije; zavrsen ili otkazan: predate kolicine do poslednje predaje.
function resolveContractDemand({ events, contracts, productId, period }) {
  const activeById = new Map((contracts ?? []).map((contract) => [contract.id, contract]));
  return (events ?? [])
    .filter((event) => event.productId === productId && event.eventType === 'order' && event.contractId !== null)
    .reduce((sum, order) => {
      const active = activeById.get(order.contractId);
      let quantity = order.quantity;
      let end = order.turn;
      if (active) {
        end = Math.max(order.turn, ...active.batches.map((batch) => Number(batch.dueTurn)));
      } else {
        const deliveries = events.filter((event) => event.contractId === order.contractId && event.eventType === 'delivery');
        quantity = deliveries.reduce((total, event) => total + event.quantity, 0);
        end = Math.max(order.turn, ...deliveries.map((event) => event.turn));
      }
      if (period < order.turn || period > end) return sum;
      return sum + quantity / (end - order.turn + 1);
    }, 0);
}

export { resolveAnnualPlan, resolveCategoryForecast, resolveContractDemand, resolveStockCoverage, updateDemandForecast };
