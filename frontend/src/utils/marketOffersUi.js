import { categoryLabel } from './procurementUi';

// Filter i sortiranje ponuda marketa (REQ-SW-160). Ključ sortiranja je `polje_smjer`; kolone registra u Nabavci
// sortiraju isto polje kao izbor "Sortiraj" (REQ-SW-1326).
const OFFER_SORT_OPTIONS = [
  { value: 'value_desc', label: 'Najbolja vrijednost za novac' },
  { value: 'price_asc', label: 'Najniža cijena' },
  { value: 'price_desc', label: 'Najviša cijena' },
  { value: 'power_desc', label: 'Najjača borbena moć' },
  { value: 'attack_desc', label: 'Najjači napad' },
  { value: 'defense_desc', label: 'Najjača odbrana' },
  { value: 'health_desc', label: 'Najviše zdravlja' },
  { value: 'stock_desc', label: 'Najviše na stanju' },
  { value: 'lead_asc', label: 'Najkraći rok' },
  { value: 'listed_desc', label: 'Najnovije na tržištu' }
];
const DEFAULT_SORT = 'value_desc';

function resolveEffectivePrice(offer) {
  return offer.freeStock > 0 ? offer.stockPrice : offer.price;
}

function resolveLeadTurns(offer) {
  if (offer.freeStock > 0) return 0;
  return offer.leadTimeTurns ?? 999;
}

const SORT_FIELDS = {
  value: { label: 'Vrijednost za novac', read: (offer) => Number(offer.valueForMoney ?? 0) },
  price: { label: 'Cijena', read: (offer) => Number(resolveEffectivePrice(offer) ?? 0) },
  power: { label: 'Borbena moć', read: (offer) => Number(offer.combatPoints ?? 0) },
  attack: { label: 'Napad', read: (offer) => Number(offer.attack ?? 0) },
  defense: { label: 'Odbrana', read: (offer) => Number(offer.defense ?? 0) },
  health: { label: 'Zdravlje', read: (offer) => Number(offer.health ?? 0) },
  stock: { label: 'Na stanju', read: (offer) => Number(offer.freeStock ?? 0) },
  lead: { label: 'Rok', read: resolveLeadTurns },
  listed: { label: 'Na tržištu od', read: (offer) => Number(offer.listedTurn ?? offer.launchedTurn ?? 0) },
  name: { label: 'Naziv', read: (offer) => String(offer.name ?? '') }
};

function parseOfferSort(key) {
  const [field, direction] = String(key ?? '').split('_');
  return SORT_FIELDS[field] && (direction === 'asc' || direction === 'desc') ? { field, direction } : parseOfferSort(DEFAULT_SORT);
}

function isOfferSortKey(key) {
  const [field, direction] = String(key ?? '').split('_');
  return Boolean(SORT_FIELDS[field]) && (direction === 'asc' || direction === 'desc');
}

// Izbor "Sortiraj" uvijek sadrži važeći ključ, i kada je zadat klikom na kolonu (npr. "Napad: od najmanjeg").
function offerSortOptions(key) {
  if (OFFER_SORT_OPTIONS.some(({ value }) => value === key) || !isOfferSortKey(key)) return OFFER_SORT_OPTIONS;
  const { field, direction } = parseOfferSort(key);
  return [...OFFER_SORT_OPTIONS, { value: key, label: `${SORT_FIELDS[field].label}: ${direction === 'asc' ? 'od najmanjeg' : 'od najvećeg'}` }];
}

function compareOffers(left, right, { field, direction }) {
  const read = SORT_FIELDS[field].read;
  const a = read(left);
  const b = read(right);
  const order = typeof a === 'string' ? a.localeCompare(b, 'sr') : a - b;
  return direction === 'asc' ? order : -order;
}

function filterAndSortOffers(offers, { search = '', category = 'all', companyId = 'all', onlyAvailable = false, sortKey = DEFAULT_SORT }) {
  const term = search.trim().toLowerCase();
  const filtered = offers.filter((offer) => {
    if (category !== 'all' && offer.category !== category) return false;
    if (companyId !== 'all' && Number(offer.companyId) !== Number(companyId)) return false;
    if (onlyAvailable && offer.unavailableReason) return false;
    if (!term) return true;
    return [offer.name, offer.family, offer.companyName, categoryLabel(offer.category)].some((text) => String(text ?? '').toLowerCase().includes(term));
  });
  const sort = parseOfferSort(sortKey);
  return [...filtered].sort((left, right) => compareOffers(left, right, sort) || left.name.localeCompare(right.name));
}

export { DEFAULT_SORT, OFFER_SORT_OPTIONS, filterAndSortOffers, isOfferSortKey, offerSortOptions, parseOfferSort, resolveEffectivePrice };
