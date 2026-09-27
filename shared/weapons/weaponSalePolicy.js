// Prodaja naoruzanja: trecoj strani (izlazi iz igre) po fiksnih 80% trzisne cene,
// drugoj drzavi po dogovorenom faktoru 80-110% trzisne cene po komadu.
const THIRD_PARTY_SALE_FACTOR_PERCENT = 80;
const STATE_SALE_FACTOR_MIN_PERCENT = 80;
const STATE_SALE_FACTOR_MAX_PERCENT = 110;

function isValidStateSaleFactor(value) {
  const percent = Number(value);
  return Number.isInteger(percent) && percent >= STATE_SALE_FACTOR_MIN_PERCENT && percent <= STATE_SALE_FACTOR_MAX_PERCENT;
}

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function resolveWeaponSaleQuote(marketUnitPrice, quantity, factorPercent) {
  const unitPrice = roundMoney((Number(marketUnitPrice) * Number(factorPercent)) / 100);
  return {
    marketUnitPrice: roundMoney(marketUnitPrice),
    factorPercent: Number(factorPercent),
    unitPrice,
    total: roundMoney(unitPrice * Number(quantity))
  };
}

export {
  STATE_SALE_FACTOR_MAX_PERCENT,
  STATE_SALE_FACTOR_MIN_PERCENT,
  THIRD_PARTY_SALE_FACTOR_PERCENT,
  isValidStateSaleFactor,
  resolveWeaponSaleQuote
};
