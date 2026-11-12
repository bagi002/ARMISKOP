// Otvoreni pregovor rezervise robu i kapacitet kao da je narudzba vec potpisana (REQ-SW-235),
// tako da paralelni pregovori drugih drzava ne mogu potrositi istu zalihu ili isti kapacitet.
// Rezervacija pokriva najzahtevniju varijantu ponude: najvise robe sa stanja i najvise proizvodnje.
function sumQuantity(batches) {
  return batches.reduce((sum, batch) => sum + Number(batch.quantity || 0), 0);
}

// Proaktivna ponuda firme rezervise tek kada drzava udje u pregovor (kontraponudom).
function isHoldingNegotiation(negotiation) {
  return negotiation.origin !== 'proactive' || negotiation.round > 1;
}

function resolveNegotiationHold(negotiation) {
  const variants = negotiation.variants ?? [];
  const stockQuantity = variants.reduce((max, variant) => Math.max(max, sumQuantity((variant.batches ?? []).filter((batch) => batch.fromStock))), 0);
  const productionVariant = variants.reduce((best, variant) => {
    const quantity = sumQuantity((variant.batches ?? []).filter((batch) => !batch.fromStock));
    return quantity > best.quantity ? { quantity, variant } : best;
  }, { quantity: 0, variant: null });
  const productionBatches = (productionVariant.variant?.batches ?? [])
    .filter((batch) => !batch.fromStock && Number(batch.quantity) > 0)
    .map((batch) => ({ dueTurn: Number(batch.dueTurn), quantity: Number(batch.quantity) }));
  return {
    negotiationId: negotiation.id,
    stateId: negotiation.stateId,
    companyId: negotiation.companyId,
    productId: negotiation.productId,
    stockQuantity,
    productionBatches
  };
}

// Indeks za kontekst industrije: rezervisana zaliha po proizvodu i fiktivni nalozi koji zauzimaju kapacitet.
function buildNegotiationHoldIndex(negotiations, { excludeNegotiationId = null } = {}) {
  const holds = negotiations
    .filter((negotiation) => negotiation.id !== excludeNegotiationId && isHoldingNegotiation(negotiation))
    .map(resolveNegotiationHold);
  const heldStockByProduct = new Map();
  const heldUnitsByProduct = new Map();
  const holdOrders = [];
  for (const hold of holds) {
    const productionQuantity = sumQuantity(hold.productionBatches);
    heldStockByProduct.set(hold.productId, (heldStockByProduct.get(hold.productId) ?? 0) + hold.stockQuantity);
    heldUnitsByProduct.set(hold.productId, (heldUnitsByProduct.get(hold.productId) ?? 0) + hold.stockQuantity + productionQuantity);
    hold.productionBatches.forEach((batch) => holdOrders.push({
      companyId: hold.companyId, productId: hold.productId, negotiationId: hold.negotiationId,
      dueTurn: batch.dueTurn, remaining: batch.quantity, carriedWork: 0
    }));
  }
  return { holds, heldStockByProduct, heldUnitsByProduct, holdOrders };
}

const EMPTY_HOLD_INDEX = Object.freeze({ holds: [], heldStockByProduct: new Map(), heldUnitsByProduct: new Map(), holdOrders: [] });

export { EMPTY_HOLD_INDEX, buildNegotiationHoldIndex, isHoldingNegotiation, resolveNegotiationHold };
