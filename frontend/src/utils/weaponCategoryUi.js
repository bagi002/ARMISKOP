import { marketWeaponCategoryOptions } from './simulationMarketUi';

// Vizuelni identitet kategorija naoruzanja na marketu (REQ-SW-256).
const CATEGORY_TONES = {
  small_arms: 'small-arms',
  tanks: 'tanks',
  armored_vehicles: 'armored',
  artillery: 'artillery',
  pvo: 'pvo',
  helicopters: 'helicopters',
  aircraft: 'aircraft'
};

const NEW_LISTING_TURNS = 4;

function categoryTone(category) {
  return CATEGORY_TONES[category] ?? 'tanks';
}

function categoryLimits(category) {
  return marketWeaponCategoryOptions.find((option) => option.value === category)?.limits ?? null;
}

function statShare(value, limits) {
  if (!limits) return 0;
  const share = Number(value ?? 0) / Math.max(1, limits.max);
  return Math.max(0.04, Math.min(1, share));
}

function buildStatBars(offer) {
  const limits = categoryLimits(offer.category);
  return [
    { key: 'attack', label: 'ATK', value: offer.attack, share: statShare(offer.attack, limits?.attack) },
    { key: 'defense', label: 'DEF', value: offer.defense, share: statShare(offer.defense, limits?.defense) },
    { key: 'health', label: 'HP', value: offer.health, share: statShare(offer.health, limits?.health) }
  ];
}

function countByCategory(offers) {
  const counts = { all: offers.length };
  offers.forEach((offer) => { counts[offer.category] = (counts[offer.category] ?? 0) + 1; });
  return counts;
}

function isNewListing(offer, timeline) {
  const listed = Number(offer.listedTurn ?? 0);
  if (offer.listedBeforeStart || listed <= 0 || !timeline) return false;
  return Number(timeline.turn) - listed <= NEW_LISTING_TURNS;
}

export { buildStatBars, categoryTone, countByCategory, isNewListing };
