// Kraj rasprodaje (REQ-SW-1493): popust raste svaki potez, a poslije osam poteza ostatak odlazi u izvoz ili otpis.
const CLEARANCE_RULES = Object.freeze({ turns: 8, firstDiscount: 0.1, discountStep: 0.04, maxDiscount: 0.4, scrapShare: 0.25 });

function resolveClearanceAge(product, turn) {
  if (product.phase !== 'clearance') return null;
  return Math.max(0, Number(turn) - Number(product.clearanceTurn ?? turn));
}

function resolveClearanceDiscount(age) {
  return Number(Math.min(CLEARANCE_RULES.maxDiscount, CLEARANCE_RULES.firstDiscount + CLEARANCE_RULES.discountStep * Math.max(0, Number(age) || 0)).toFixed(4));
}

// Rasprodaja smije ispod obicne donje granice cijene; ostali modeli zadrzavaju granice trzista.
function resolveProductLimits(product, limits, turn) {
  const age = resolveClearanceAge(product, turn);
  return age === null ? limits : { ...limits, floor: Math.min(limits.floor, -resolveClearanceDiscount(age)) };
}

// Roba na rasprodaji vrijedi firmi onoliko koliko bi dobila izvozom, pa je ponuda isplativa i ispod troska izrade.
function resolveOfferUnitCost(product) {
  return product.phase === 'clearance' ? product.unitCost * CLEARANCE_RULES.scrapShare : product.unitCost;
}

function resolveClearanceTurn(product, phase, turn) {
  return phase === 'clearance' ? product.clearanceTurn ?? turn : null;
}

function isClearanceOver(product, turn) {
  return product.clearanceTurn !== null && Number(resolveClearanceAge(product, turn)) >= CLEARANCE_RULES.turns;
}

function resolveScrapValue(product, quantity) {
  return Number((product.unitCost * CLEARANCE_RULES.scrapShare * Number(quantity)).toFixed(2));
}

export {
  CLEARANCE_RULES, isClearanceOver, resolveClearanceAge, resolveClearanceDiscount, resolveClearanceTurn, resolveOfferUnitCost, resolveProductLimits, resolveScrapValue
};
