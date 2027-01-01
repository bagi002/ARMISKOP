import { STATE_SALE_FACTOR_MAX_PERCENT, STATE_SALE_FACTOR_MIN_PERCENT } from '../../weapons/weaponSalePolicy.js';
import { pricePerPoint } from '../generalProcurementPlanner.js';

// Prodaja zastarjelog naoružanja (REQ-SW-1534): samo drugoj državi koja ga plaća iz svoje kase i kojoj je po poenu
// jeftinije od njene najbolje ponude. Treća strana se ne koristi, pa prodaja ne stvara novac. Bez kupca oružje ostaje u
// Rezervi, a general ga otpisuje po svom pragu (general.retire).

// Najviša cijena (80–110 % tržišne) po kojoj se kupcu još isplati ovo umjesto nove ponude; null kad mu se ne isplati.
function resolveSaleFactor(stack, buyerOffer) {
  const marketPerPoint = pricePerPoint(buyerOffer);
  const ownPerPoint = stack.price / stack.unitPoints;
  if (!(ownPerPoint > 0)) return null;
  if (marketPerPoint === null) return STATE_SALE_FACTOR_MAX_PERCENT;
  const factor = Math.min(STATE_SALE_FACTOR_MAX_PERCENT, Math.floor((marketPerPoint / ownPerPoint) * 100) - 1);
  return factor >= STATE_SALE_FACTOR_MIN_PERCENT ? factor : null;
}

// stacks: [{ id, name, category, quantity (višak), price, unitPoints }]; buyers po redu prvenstva:
// [{ stateId, name, armyId, gaps: { kategorija: komada }, spendable, offers }]. Kupac troši najviše polovinu novca vojske.
function planObsoleteSales({ stacks, buyers }) {
  const left = buyers.map((buyer) => ({ ...buyer, gaps: { ...buyer.gaps }, money: Math.max(0, buyer.spendable) / 2 }));
  const actions = [];
  stacks.forEach((stack) => {
    let quantity = stack.quantity;
    left.forEach((buyer) => {
      const factorPercent = quantity > 0 && buyer.gaps[stack.category] > 0 ? resolveSaleFactor(stack, buyer.offers?.[stack.category]) : null;
      if (factorPercent === null) return;
      const unitPrice = (stack.price * factorPercent) / 100;
      const sold = Math.min(quantity, buyer.gaps[stack.category], Math.floor(buyer.money / unitPrice));
      if (sold <= 0) return;
      quantity -= sold;
      buyer.gaps[stack.category] -= sold;
      buyer.money -= sold * unitPrice;
      actions.push({
        kind: 'sell', stackId: stack.id, quantity: sold, buyerStateId: buyer.stateId, buyerArmyId: buyer.armyId, factorPercent, total: sold * unitPrice,
        reason: `Prodato ${stack.name} x${sold} državi ${buyer.name} za ${Math.round(sold * unitPrice).toLocaleString('sr-RS')} EUR: zastarjelo, a jedinicama ne treba`
      });
    });
  });
  return actions;
}

export { planObsoleteSales, resolveSaleFactor };
