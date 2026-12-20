import { resolveDirectoryReturnPath, withReturnPath } from './cityReturnPath.js';
import { OFFER_SORT_OPTIONS } from './marketOffersUi.js';
import { formatInteger, formatMoney } from './procurementUi.js';
import { contractArmyLink } from './tenderScreenUi.js';

const OFFER_QUERY = { search: 'q', category: 'category', companyId: 'company', onlyAvailable: 'available', sortKey: 'sort' };

function readOfferFilters(params) {
  const sort = params.get(OFFER_QUERY.sortKey);
  return {
    search: params.get(OFFER_QUERY.search) ?? '',
    category: params.get(OFFER_QUERY.category) ?? 'all',
    companyId: params.get(OFFER_QUERY.companyId) ?? 'all',
    onlyAvailable: params.get(OFFER_QUERY.onlyAvailable) === '1',
    sortKey: OFFER_SORT_OPTIONS.some(({ value }) => value === sort) ? sort : 'value_desc'
  };
}

function describeMarketOffer(offer, buyer) {
  const stock = Number(offer.freeStock) > 0;
  const production = Boolean(offer.canProduce && Number(offer.producibleUnits ?? offer.maxOrderQuantity) > 0);
  const capacityFull = Boolean(offer.capacityFull);
  const unavailable = offer.unavailableReason ?? (!stock && !production && !capacityFull ? 'Trenutno nema raspoložive količine.' : null);
  const unitPrice = stock ? offer.stockPrice : production ? offer.price : null;
  const lead = stock ? 'Pri potpisu' : production && offer.leadTimeTurns != null ? `${formatInteger(offer.leadTimeTurns)} pot.` : '—';
  const affordability = buyer?.budget != null && unitPrice != null && Number(buyer.budget) < Number(unitPrice);
  const price = unitPrice == null ? '—' : formatMoney(unitPrice);
  if (unavailable) return { label: 'Nedostupno', tone: 'red', price, lead, reason: unavailable, blocked: true, unavailable: true };
  if (!buyer) return { label: stock ? 'Na stanju' : 'Proizvodnja', tone: 'neutral', price, lead, reason: 'Izaberi kupca za zahtjev.', blocked: true };
  if (capacityFull) return { label: 'Kapacitet popunjen', tone: 'gold', price, lead, reason: 'Možeš poslati upit. Kompanija može odbiti zahtjev ili ponuditi manju količinu.', blocked: false };
  if (affordability) return { label: 'Iznad kase', tone: 'gold', price, lead, reason: 'Kasa je manja od cijene komada. Uplata pri potpisu zavisi od ugovorene varijante.', blocked: false };
  return { label: stock ? `${formatInteger(offer.freeStock)} na stanju` : 'Proizvodnja', tone: 'green', price, lead, blocked: false };
}

function marketContractLink(simulationId, armyId, contractId, returnTo) {
  const base = contractArmyLink(simulationId, armyId);
  return base ? withReturnPath(`${base}&contract=${contractId}`, returnTo) : null;
}

function marketReturnPath(params, simulationId) {
  return resolveDirectoryReturnPath(params, simulationId, 'market');
}

export { describeMarketOffer, marketContractLink, marketReturnPath, OFFER_QUERY, readOfferFilters };
