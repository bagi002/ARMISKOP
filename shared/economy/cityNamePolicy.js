import { nameKey } from '../naming/uniqueNames.js';

// Podrazumevana imena gradova: koren + nastavak (npr. Belograd, Dubovac, Lipica).
const CITY_NAME_ROOTS = Object.freeze([
  'Bel', 'Dub', 'Kral', 'Ras', 'Mor', 'Zlat', 'Sokol', 'Vuk', 'Brez', 'Lip', 'Kamen', 'Jasen',
  'Vid', 'Star', 'Rad', 'Mil', 'Drag', 'Ljub', 'Bor', 'Hrast', 'Ozr', 'Bistr', 'Srebr', 'Vis',
  'Topl', 'Sun', 'Jelen', 'Oreh', 'Javor', 'Grab', 'Klen', 'Vran', 'Orl', 'Zelen', 'Plav', 'Tis'
]);
const CITY_NAME_SUFFIXES = Object.freeze([
  'ograd', 'ovo', 'evac', 'ica', 'in', 'ac', 'ane', 'ovac', 'iste', 'opolje', 'ovica', 'ino'
]);
const CITY_NAME_POOL = Object.freeze(
  CITY_NAME_ROOTS.flatMap((root) => CITY_NAME_SUFFIXES.map((suffix) => `${root}${suffix}`))
);

function hashText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Deterministicki izbor po drzavi i indeksu; usedKeys (nameKey zauzetih imena) sprecava duplikate u svetu.
function pickDefaultCityName(stateName, index, usedKeys = new Set()) {
  const start = hashText(`${String(stateName ?? '').trim()}#${index}`) % CITY_NAME_POOL.length;
  for (let offset = 0; offset < CITY_NAME_POOL.length; offset += 1) {
    const name = CITY_NAME_POOL[(start + offset) % CITY_NAME_POOL.length];
    if (!usedKeys.has(nameKey(name))) return name;
  }
  const base = CITY_NAME_POOL[start];
  let suffix = 2;
  while (usedKeys.has(nameKey(`${base} ${suffix}`))) suffix += 1;
  return `${base} ${suffix}`;
}

export { CITY_NAME_POOL, pickDefaultCityName };
