import { resolveWeaponUnitPoints } from './weaponPoints.js';

// Granice snage naoruzanja (REQ-SW-1483): jedan izvor za dizajn, cijenu, tendere i obrazac tendera.
// min i max su granica kategorije; model preko max je dozvoljen samo do apsolutnog maksimuma i uz penale.
// Puske (REQ-SW-321) imaju statistike ispod 3, pa se zaokruzuju na dvije decimale.
const WEAPON_STAT_KEYS = Object.freeze(['attack', 'defense', 'health']);
const WEAPON_CATEGORY_LIMITS = Object.freeze({
  small_arms: {
    label: 'Puške',
    statDecimals: 2,
    attack: { min: 0.3, max: 1.8 },
    defense: { min: 0.2, max: 1.2 },
    health: { min: 0.5, max: 2.4 }
  },
  armored_vehicles: {
    label: 'Oklopna vozila',
    attack: { min: 10, max: 40 },
    defense: { min: 12, max: 50 },
    health: { min: 16, max: 62 }
  },
  artillery: {
    label: 'Artiljerija',
    attack: { min: 25, max: 95 },
    defense: { min: 7, max: 30 },
    health: { min: 25, max: 80 }
  },
  tanks: {
    label: 'Tenkovi',
    attack: { min: 35, max: 110 },
    defense: { min: 45, max: 120 },
    health: { min: 62, max: 180 }
  },
  pvo: {
    label: 'PVO',
    attack: { min: 20, max: 85 },
    defense: { min: 35, max: 115 },
    health: { min: 34, max: 84 }
  },
  helicopters: {
    label: 'Helikopteri',
    attack: { min: 40, max: 125 },
    defense: { min: 20, max: 72 },
    health: { min: 50, max: 150 }
  },
  aircraft: {
    label: 'Avioni',
    attack: { min: 65, max: 210 },
    defense: { min: 30, max: 98 },
    health: { min: 126, max: 261 }
  }
});

// Udio 1 je granica kategorije, a 1,2 apsolutni maksimum. Svaka jedinica preko granice u izradi vrijedi
// 3 obicne, a pri samom vrhu 6 (3 + 15 x prekoracenje), pa skuplja i cijenu i rad na liniji.
const ABSOLUTE_SHARE = 1.2;
const OVER_LIMIT_PENALTY = Object.freeze({ base: 3, slope: 15 });

function readLimits(category) {
  const limits = WEAPON_CATEGORY_LIMITS[category];
  if (!limits) throw new Error(`Nepoznata kategorija naoružanja: ${category}.`);
  return limits;
}

function mapStats(resolve) {
  return Object.fromEntries(WEAPON_STAT_KEYS.map((key) => [key, resolve(key)]));
}

// Do granice udio ide od najslabijeg do najjaceg modela; preko granice je srazmjeran granici (1,1 = 10 % vise).
function resolveStatsAtShares(category, shares) {
  const limits = readLimits(category);
  const precision = 10 ** (limits.statDecimals ?? 0);
  return mapStats((key) => {
    const { min, max } = limits[key];
    const share = Math.min(ABSOLUTE_SHARE, Math.max(0, Number(shares[key]) || 0));
    return Math.round((share <= 1 ? min + share * (max - min) : max * share) * precision) / precision;
  });
}

function resolveStatShare(category, key, value) {
  const { min, max } = readLimits(category)[key];
  const number = Number(value) || 0;
  return number <= max ? Math.max(0, (number - min) / Math.max(1e-6, max - min)) : Math.min(ABSOLUTE_SHARE, number / max);
}

function resolveCeiling(category, share) {
  const stats = resolveStatsAtShares(category, mapStats(() => share));
  return { ...stats, points: resolveWeaponUnitPoints(stats) };
}

const resolveStandardMaximum = (category) => resolveCeiling(category, 1);
const resolveAbsoluteMaximum = (category) => resolveCeiling(category, ABSOLUTE_SHARE);

// Koliko je najjaca osobina preko granice: 0 u granici, najvise 0,2.
function resolveOverLimitShare(category, stats) {
  const limits = readLimits(category);
  return Number(WEAPON_STAT_KEYS.reduce((worst, key) => Math.max(worst, Number(stats[key]) / limits[key].max - 1), 0).toFixed(4));
}

// Statistike kako ih placa proizvodnja: dio preko granice se mnozi penalom, dio u granici ostaje isti.
function resolveProductionStats(category, stats) {
  const limits = WEAPON_CATEGORY_LIMITS[category];
  return mapStats((key) => {
    const value = Number(stats[key]);
    const max = limits?.[key].max;
    if (!limits || !(value > max)) return value;
    return max + (value - max) * (OVER_LIMIT_PENALTY.base + OVER_LIMIT_PENALTY.slope * (value / max - 1));
  });
}

// Modernizacija (REQ-SW-1495) podize svaku osobinu za 20 %, ali nikad preko apsolutnog maksimuma kategorije.
// Naoruzanje koje je vec iznad maksimuma ne gubi nista.
const MODERNIZATION_FACTOR = 1.2;

function resolveModernizedStats(category, stats) {
  const ceiling = resolveAbsoluteMaximum(category);
  return mapStats((key) => {
    const current = Number(stats[key]);
    return Math.max(current, Math.min(current * MODERNIZATION_FACTOR, ceiling[key]));
  });
}

export {
  ABSOLUTE_SHARE,
  OVER_LIMIT_PENALTY,
  WEAPON_CATEGORY_LIMITS,
  WEAPON_STAT_KEYS,
  resolveAbsoluteMaximum,
  resolveModernizedStats,
  resolveOverLimitShare,
  resolveProductionStats,
  resolveStandardMaximum,
  resolveStatShare,
  resolveStatsAtShares
};
