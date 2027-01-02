// Tehnologija države (REQ-SW-1610): grane, cijena nivoa po stanovništvu, mekani plafon, zastarijevanje i sustizanje.
const TECHNOLOGY_POINTS_BASE = 250;
const TECHNOLOGY_REFERENCE_POPULATION = 600000;
const TECHNOLOGY_PLATEAU_LEVEL = 8;
const TECHNOLOGY_PLATEAU_GROWTH = 1.35;
const TECHNOLOGY_DECAY_RATE = 0.01;
const TECHNOLOGY_CATCH_UP_PER_LEVEL = 0.3;

// Svih šest grana (REQ-052, REQ-SW-1700). perLevel je udio po nivou; affects kaže na šta grana djeluje.
// saves: grana ne diže prihod nego dijeli trošak sa (1 + perLevel × nivo); ministry: ministar koji je predlaže.
const TECHNOLOGY_BRANCHES = Object.freeze([
  { key: 'industry', label: 'Industrija', perLevel: 0.035, affects: 'profit svih fabrika', open: true },
  { key: 'computing', label: 'Računarstvo', perLevel: 0.035, affects: 'prihod razvojnih kompanija', open: true },
  { key: 'construction', label: 'Gradnja', perLevel: 0.035, affects: 'cijenu infrastrukture i novih fabrika', saves: true, ministry: 'infrastructure', open: true },
  { key: 'energy', label: 'Energetika', perLevel: 0.12, affects: 'propadanje fabrika, centara i kompanija', saves: true, open: true },
  { key: 'medicine', label: 'Medicina', perLevel: 0.04, affects: 'smrtnost', saves: true, ministry: 'interior', open: true },
  { key: 'military', label: 'Vojna tehnika', perLevel: 0.03, affects: 'održavanje i modernizaciju vojske', saves: true, ministry: 'defense', open: true }
].map(Object.freeze));

const OPEN_TECHNOLOGY_BRANCHES = Object.freeze(TECHNOLOGY_BRANCHES.filter((branch) => branch.open));
const DEFAULT_TECHNOLOGY_BRANCH = 'industry';

function findTechnologyBranch(key) {
  return TECHNOLOGY_BRANCHES.find((branch) => branch.key === key) ?? null;
}

function isOpenTechnologyBranch(key) {
  return Boolean(findTechnologyBranch(key)?.open);
}

function populationScale(population) {
  return Math.sqrt(Math.max(1, Number(population) || 0) / TECHNOLOGY_REFERENCE_POPULATION);
}

// Poeni koje traži sam korak sa nivoa n-1 na n. Iznad plafona je svaki korak još 35 % skuplji od prethodnog.
function resolveTechnologyStep(level, population) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  const plateau = TECHNOLOGY_PLATEAU_GROWTH ** Math.max(0, safeLevel - TECHNOLOGY_PLATEAU_LEVEL);
  return 2 * TECHNOLOGY_POINTS_BASE * safeLevel * plateau * populationScale(population);
}

// Ukupno poena potrebnih za nivo n: do plafona 250 × n × (n + 1) × √(stanovnika ÷ 600.000).
function resolveTechnologyThreshold(level, population) {
  const target = Math.max(0, Math.floor(Number(level) || 0));
  const usual = Math.min(target, TECHNOLOGY_PLATEAU_LEVEL);
  let total = TECHNOLOGY_POINTS_BASE * usual * (usual + 1) * populationScale(population);
  for (let step = TECHNOLOGY_PLATEAU_LEVEL + 1; step <= target; step += 1) total += resolveTechnologyStep(step, population);
  return total;
}

// Tolerancija čuva nivo od greške zaokruživanja kad su poeni upisani tačno na prag (prenos nivoa).
function resolveTechnologyLevel(points, population) {
  const value = Math.max(0, Number(points) || 0) * (1 + 1e-9);
  let level = 0;
  while (resolveTechnologyThreshold(level + 1, population) <= value) level += 1;
  return level;
}

// Prenos nivoa na drugu državu (ulazak i izlazak članice, #1183): prenosi se nivo, a poeni se računaju iznova.
function resolvePointsForLevel(level, population) {
  return resolveTechnologyThreshold(level, population);
}

function resolveCatchUpFactor(level, bestLevel) {
  return 1 + TECHNOLOGY_CATCH_UP_PER_LEVEL * Math.max(0, (Number(bestLevel) || 0) - (Number(level) || 0));
}

// Znanje zastarijeva 1 % po potezu, pa tek onda dolaze novi poeni (istraživači koji daju 1 % praga čuvaju nivo).
function advanceTechnology({ points = 0, research = 0, population, bestLevel = 0 }) {
  const level = resolveTechnologyLevel(points, population);
  const gained = Math.max(0, research) * resolveCatchUpFactor(level, bestLevel);
  const next = Math.max(0, points) * (1 - TECHNOLOGY_DECAY_RATE) + gained;
  return { points: next, level: resolveTechnologyLevel(next, population), gained };
}

// Množilac učinka grane: 1 + udio × nivo.
function resolveTechnologyFactor(branchKey, level) {
  return 1 + (findTechnologyBranch(branchKey)?.perLevel ?? 0) * Math.max(0, Math.floor(Number(level) || 0));
}

function isNearPlateau(level) {
  return (Number(level) || 0) >= TECHNOLOGY_PLATEAU_LEVEL - 1;
}

export {
  DEFAULT_TECHNOLOGY_BRANCH,
  OPEN_TECHNOLOGY_BRANCHES,
  TECHNOLOGY_BRANCHES,
  TECHNOLOGY_CATCH_UP_PER_LEVEL,
  TECHNOLOGY_DECAY_RATE,
  TECHNOLOGY_PLATEAU_GROWTH,
  TECHNOLOGY_PLATEAU_LEVEL,
  advanceTechnology,
  findTechnologyBranch,
  isNearPlateau,
  isOpenTechnologyBranch,
  resolveCatchUpFactor,
  resolvePointsForLevel,
  resolveTechnologyFactor,
  resolveTechnologyLevel,
  resolveTechnologyStep,
  resolveTechnologyThreshold
};
