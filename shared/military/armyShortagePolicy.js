import { pickPlural } from '../naming/plural.js';

// Stvarni manjak opreme (REQ-SW-1335, REQ-SW-1374, REQ-SW-1401): isti racun za dosije vojske i spisak "Za ovaj potez".
const CATEGORY_NOUNS = Object.freeze({
  small_arms: ['puška', 'puške', 'pušaka'],
  armored_vehicles: ['oklopno vozilo', 'oklopna vozila', 'oklopnih vozila'],
  artillery: ['artiljerijsko oruđe', 'artiljerijska oruđa', 'artiljerijskih oruđa'],
  tanks: ['tenk', 'tenka', 'tenkova'],
  pvo: ['PVO', 'PVO', 'PVO'],
  helicopters: ['helikopter', 'helikoptera', 'helikoptera'],
  aircraft: ['avion', 'aviona', 'aviona']
});

const formatCount = (count) => Math.round(count).toLocaleString('sr-RS');

function describeCategoryCount(category, count, label = category) {
  const nouns = CATEGORY_NOUNS[category];
  return `${formatCount(count)} ${nouns ? pickPlural(count, nouns) : label}`;
}

// Sta pokriva manjak: Rezerva, naruceno koje jos nije stiglo i ono sto zaista treba nabaviti.
function resolveShortageCover(missing, inReserve, ordered) {
  const reserve = Math.max(0, Number(inReserve) || 0);
  const arriving = Math.max(0, Number(ordered) || 0);
  return { fromReserve: Math.min(missing, reserve), arriving, toBuy: Math.max(0, missing - reserve - arriving) };
}

// Manjak po kategoriji: zbir "nedostaje" iz formacijskih tablica jedinica, umanjen za Rezervu i narudzbe.
// categories: [{ key: polje sa brojem komada, value: kategorija }]; incoming: { [key]: naruceni komadi }.
function resolveArmyShortage(groups, categories, incoming) {
  const units = groups.filter((group) => group.type === 'unit' && !group.isDefault && Array.isArray(group.capacity));
  const reserve = groups.find((group) => group.isDefault) ?? null;
  return categories.map((category) => {
    const short = units
      .map((unit) => Number(unit.capacity.find((row) => row.category === category.value)?.missing ?? 0))
      .filter((missing) => missing > 0);
    const missing = short.reduce((sum, value) => sum + value, 0);
    return { ...category, missing, unitCount: short.length, ...resolveShortageCover(missing, reserve?.[category.key], incoming?.[category.key]) };
  }).filter((row) => row.missing > 0);
}

export { describeCategoryCount, resolveArmyShortage, resolveShortageCover };
