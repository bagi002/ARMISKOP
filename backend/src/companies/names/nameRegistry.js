import { ARMORED_VEHICLE_NAMES, TANK_NAMES } from './groundVehicleNames.js';
import { AIR_DEFENSE_NAMES, ARTILLERY_NAMES } from './fireSupportNames.js';
import { AIRCRAFT_NAMES, HELICOPTER_NAMES } from './aviationNames.js';
import { SMALL_ARMS_NAMES } from './smallArmsNames.js';

// Registar stvarnih oznaka naoruzanja: porodica pripada jednoj firmi, verzije slede stvarne pa pravilo stila.
const REGISTRY = Object.freeze({
  small_arms: SMALL_ARMS_NAMES,
  tanks: TANK_NAMES,
  armored_vehicles: ARMORED_VEHICLE_NAMES,
  artillery: ARTILLERY_NAMES,
  pvo: AIR_DEFENSE_NAMES,
  aircraft: AIRCRAFT_NAMES,
  helicopters: HELICOPTER_NAMES
});

const LETTER_CATEGORIES = new Set(['aircraft', 'helicopters', 'pvo']);
const NUMBERED_SUFFIXES = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
const VERSION_SUFFIXES = Object.freeze({
  eastern: () => ['A', 'B', 'M', 'M1', 'M2', 'M3', 'M4', 'M5'],
  western: (category) => (LETTER_CATEGORIES.has(category) ? ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] : NUMBERED_SUFFIXES),
  european: (category) => (LETTER_CATEGORIES.has(category) ? ['B', 'C', 'D', 'E', 'F', 'G'] : NUMBERED_SUFFIXES)
});
const FAMILY_PATTERNS = Object.freeze({
  eastern: {
    small_arms: ['AK-', 101, 1], tanks: ['T-', 94, 2], armored_vehicles: ['BMP-', 5, 1], artillery: ['2S', 41, 2],
    pvo: ['S-', 550, 50], helicopters: ['Mi-', 40, 2], aircraft: ['Su-', 59, 2]
  },
  western: {
    small_arms: ['M', 27, 2], tanks: ['M', 12, 2], armored_vehicles: ['M', 1330, 10], artillery: ['M', 1310, 10],
    pvo: ['MIM-', 130, 2], helicopters: ['AH-', 80, 2], aircraft: ['F-', 38, 2]
  }
});
const VARIANT_SUFFIXES = Object.freeze({ economy: 'E', specialized: 'S' });

function normalizeEntry(entry) {
  if (typeof entry === 'string') {
    return { root: entry, versions: [entry] };
  }

  return { root: entry.root, versions: entry.versions?.length ? [...entry.versions] : [entry.root] };
}

function listFamilies(category, style) {
  return (REGISTRY[category]?.[style] ?? []).map(normalizeEntry);
}

// "T-72"+"A" -> "T-72A"; "M1 Abrams"+"A1" -> "M1A1 Abrams"; "Leopard 2"+"A4" -> "Leopard 2A4"; "Gripen"+"C" -> "Gripen C".
function appendDesignationSuffix(name, suffix) {
  const tokens = String(name).split(' ');

  if (tokens.length > 1 && /\d/.test(tokens[0])) {
    tokens[0] = `${tokens[0]}${suffix}`;
    return tokens.join(' ');
  }

  return /\d$/.test(name) ? `${name}${suffix}` : `${name} ${suffix}`;
}

function resolveVersionName(entry, versionIndex, style, category) {
  const family = normalizeEntry(entry);
  const index = Math.max(0, Number(versionIndex) || 0);

  if (index < family.versions.length) {
    return family.versions[index];
  }

  const suffixes = (VERSION_SUFFIXES[style] ?? VERSION_SUFFIXES.eastern)(category);
  const generated = suffixes
    .map((suffix) => appendDesignationSuffix(family.root, suffix))
    .filter((candidate) => !family.versions.includes(candidate));
  const position = index - family.versions.length;

  return generated[position] ?? appendDesignationSuffix(family.root, `${suffixes[suffixes.length - 1]}${position}`);
}

// Ekonomicna varijanta dobija sufiks E, specijalizovana S, uz poslednju oznaku sa brojem.
function resolveVariantName(versionName, variant) {
  const suffix = VARIANT_SUFFIXES[variant];

  if (!suffix) {
    return versionName;
  }

  const tokens = String(versionName).split(' ');
  const digitIndex = tokens.map((token) => /\d/.test(token)).lastIndexOf(true);

  if (digitIndex < 0) {
    return `${versionName}-${suffix}`;
  }

  tokens[digitIndex] = `${tokens[digitIndex]}${suffix}`;
  return tokens.join(' ');
}

function generateFamilyRoot(category, style, usedFamilies) {
  const pattern = FAMILY_PATTERNS[style]?.[category];

  if (pattern) {
    const [prefix, start, step] = pattern;
    for (let number = start; number < start + step * 500; number += step) {
      const candidate = `${prefix}${number}`;
      if (!usedFamilies.has(candidate)) return candidate;
    }
  }

  const roots = listFamilies(category, style).map((family) => family.root);
  for (let generation = 1; generation < 50; generation += 1) {
    const suffix = generation === 1 ? 'NG' : `NG${generation}`;
    const candidate = roots.map((root) => `${root} ${suffix}`).find((root) => !usedFamilies.has(root));
    if (candidate) return candidate;
  }

  throw new Error('Registar naziva je iscrpljen za ovu kategoriju.');
}

// Bira slobodnu porodicu najblizu zeljenom indeksu (0 = najstarija); minIndex trazi noviju od postojece.
function pickFamily(category, style, usedFamilies, { preferredIndex = 0, minIndex = -1 } = {}) {
  const families = listFamilies(category, style).map((family, index) => ({ ...family, index }));
  const free = families.filter((family) => !usedFamilies.has(family.root) && family.index > minIndex);

  if (free.length === 0) {
    const root = generateFamilyRoot(category, style, usedFamilies);
    return { root, versions: [root], index: families.length, generated: true };
  }

  free.sort((left, right) => Math.abs(left.index - preferredIndex) - Math.abs(right.index - preferredIndex)
    || left.index - right.index);
  return { ...free[0], generated: false };
}

function resolvePreferredFamilyIndex(category, style, techLevel) {
  const count = listFamilies(category, style).length;
  return Math.round(Math.min(1, Math.max(0, Number(techLevel) || 0)) * Math.max(0, count - 1));
}

function findFamilyEntry(category, style, root) {
  return listFamilies(category, style).find((family) => family.root === root) ?? { root, versions: [root] };
}

export {
  appendDesignationSuffix,
  findFamilyEntry,
  listFamilies,
  pickFamily,
  resolvePreferredFamilyIndex,
  resolveVariantName,
  resolveVersionName
};
