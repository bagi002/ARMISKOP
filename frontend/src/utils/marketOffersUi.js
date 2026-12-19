import { categoryLabel } from './procurementUi';

// Filter i sortiranje ponuda marketa (REQ-SW-160).
const OFFER_SORT_OPTIONS = [
  { value: 'value_desc', label: 'Najbolja vrijednost za novac' },
  { value: 'price_asc', label: 'Najniža cijena' },
  { value: 'price_desc', label: 'Najviša cijena' },
  { value: 'power_desc', label: 'Najjača borbena moć' },
  { value: 'stock_desc', label: 'Najviše na stanju' },
  { value: 'lead_asc', label: 'Najkraći rok' },
  { value: 'listed_desc', label: 'Najnovije na tržištu' }
];

function resolveEffectivePrice(offer) {
  return offer.freeStock > 0 ? offer.stockPrice : offer.price;
}

function resolveLeadTurns(offer) {
  if (offer.freeStock > 0) return 0;
  return offer.leadTimeTurns ?? 999;
}

const SORTERS = {
  value_desc: (left, right) => right.valueForMoney - left.valueForMoney,
  price_asc: (left, right) => resolveEffectivePrice(left) - resolveEffectivePrice(right),
  price_desc: (left, right) => resolveEffectivePrice(right) - resolveEffectivePrice(left),
  power_desc: (left, right) => right.combatPoints - left.combatPoints,
  stock_desc: (left, right) => right.freeStock - left.freeStock,
  lead_asc: (left, right) => resolveLeadTurns(left) - resolveLeadTurns(right),
  listed_desc: (left, right) => Number(right.listedTurn ?? right.launchedTurn ?? 0) - Number(left.listedTurn ?? left.launchedTurn ?? 0)
};

function filterAndSortOffers(offers, { search = '', category = 'all', companyId = 'all', onlyAvailable = false, sortKey = 'value_desc' }) {
  const term = search.trim().toLowerCase();
  const filtered = offers.filter((offer) => {
    if (category !== 'all' && offer.category !== category) return false;
    if (companyId !== 'all' && Number(offer.companyId) !== Number(companyId)) return false;
    if (onlyAvailable && offer.unavailableReason) return false;
    if (!term) return true;
    return [offer.name, offer.family, offer.companyName, categoryLabel(offer.category)].some((text) => String(text ?? '').toLowerCase().includes(term));
  });
  const sorter = SORTERS[sortKey] ?? SORTERS.value_desc;
  return [...filtered].sort((left, right) => sorter(left, right) || left.name.localeCompare(right.name));
}

export { OFFER_SORT_OPTIONS, filterAndSortOffers, resolveEffectivePrice };
