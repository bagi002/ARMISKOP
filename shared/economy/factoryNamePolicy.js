import { nameKey } from '../naming/uniqueNames.js';

// Podrazumevana imena fabrika: vrsta + naziv (npr. Celicana Iskra, Rafinerija Zora).
const FACTORY_NAME_TYPES = Object.freeze([
  'Čeličana', 'Livnica', 'Rafinerija', 'Elektrana', 'Cementara', 'Staklara', 'Brodogradilište',
  'Fabrika municije', 'Fabrika oružja', 'Fabrika traktora', 'Fabrika automobila', 'Fabrika aviona',
  'Fabrika elektronike', 'Fabrika obuće', 'Tekstilni kombinat', 'Hemijska industrija',
  'Mašinska industrija', 'Duvanska industrija', 'Rudnik', 'Mlin', 'Pivara', 'Papirnica', 'Ciglana', 'Kablovi'
]);
const FACTORY_NAME_EPITHETS = Object.freeze([
  'Iskra', 'Zora', 'Sloboda', 'Napredak', 'Jedinstvo', 'Polet', 'Budućnost', 'Pobjeda', 'Snaga', 'Sjever',
  'Jug', 'Istok', 'Zapad', 'Sokol', 'Orao', 'Munja', 'Grom', 'Kristal', 'Dijamant', 'Titan',
  'Vulkan', 'Kosmos', 'Galeb', 'Javor', 'Hrast', 'Planina', 'Dolina', 'Ravnica', 'Obala', 'Zvijezda'
]);
const FACTORY_NAME_POOL = Object.freeze(
  FACTORY_NAME_TYPES.flatMap((type) => FACTORY_NAME_EPITHETS.map((epithet) => `${type} ${epithet}`))
);
// Uzastopni predlozi idu korakom uzajamno prostim sa velicinom skupa, pa se vrste i nazivi mesaju.
const FACTORY_NAME_STEP = 7 * FACTORY_NAME_EPITHETS.length + 11;

function hashText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Deterministicki predlog po gradu i rednom broju fabrike; usedNames su imena fabrika u simulaciji.
function pickDefaultFactoryName(cityName, index, usedNames = []) {
  const usedKeys = new Set([...usedNames].map(nameKey));
  const size = FACTORY_NAME_POOL.length;
  const start = hashText(`${String(cityName ?? '').trim()}#${index}`) % size;
  for (let offset = 0; offset < size; offset += 1) {
    const name = FACTORY_NAME_POOL[(start + offset * FACTORY_NAME_STEP) % size];
    if (!usedKeys.has(nameKey(name))) return name;
  }
  const base = FACTORY_NAME_POOL[start];
  let suffix = 2;
  while (usedKeys.has(nameKey(`${base} ${suffix}`))) suffix += 1;
  return `${base} ${suffix}`;
}

export { FACTORY_NAME_POOL, pickDefaultFactoryName };
