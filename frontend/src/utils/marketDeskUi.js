import { resolveDirectoryReturnPath, withReturnPath } from './cityReturnPath.js';
import { DEFAULT_SORT, isOfferSortKey, parseOfferSort } from './marketOffersUi.js';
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
    sortKey: isOfferSortKey(sort) ? sort : DEFAULT_SORT
  };
}

// Kolone registra ponuda koje se sortiraju klikom na zaglavlje (REQ-SW-1326). Karakteristike i dostupnost prvo
// idu od najvećeg, a naziv, cijena i rok od najmanjeg.
const OFFER_COLUMN_SORT = { name: 'name', stock: 'stock', attack: 'attack', defense: 'defense', health: 'health', power: 'power', price: 'price', lead: 'lead' };
const ASCENDING_FIRST = new Set(['name', 'price', 'lead']);

function offerTableSort(sortKey) {
  const { field, direction } = parseOfferSort(sortKey);
  const column = Object.keys(OFFER_COLUMN_SORT).find((key) => OFFER_COLUMN_SORT[key] === field);
  return column ? { key: column, direction } : null;
}

function nextOfferSortKey(sortKey, column) {
  const field = OFFER_COLUMN_SORT[column];
  if (!field) return sortKey;
  const current = parseOfferSort(sortKey);
  if (current.field === field) return `${field}_${current.direction === 'asc' ? 'desc' : 'asc'}`;
  return `${field}_${ASCENDING_FIRST.has(field) ? 'asc' : 'desc'}`;
}

function hasOfferFilters(filters) {
  return Boolean(filters.search) || filters.category !== 'all' || filters.companyId !== 'all' || filters.onlyAvailable || filters.sortKey !== DEFAULT_SORT;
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

export { describeMarketOffer, hasOfferFilters, marketContractLink, marketReturnPath, nextOfferSortKey, OFFER_QUERY, offerTableSort, readOfferFilters };
