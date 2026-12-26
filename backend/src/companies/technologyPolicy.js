import { TECH } from './companyConstants.js';

// Tehnoloski nivo T po kategoriji sa opadajucim prinosom (plan 5.4) i matrica susednosti kategorija (plan 6.8).
const ADJACENCY = Object.freeze({
  small_arms: { armored_vehicles: [0.8, 0.5], artillery: [0.8, 0.5] },
  armored_vehicles: { artillery: [0.7, 0.6], tanks: [0.5, 0.8], small_arms: [0.6, 0.7] },
  artillery: { armored_vehicles: [0.7, 0.6], tanks: [0.7, 0.6], pvo: [0.7, 0.6], small_arms: [0.6, 0.7] },
  tanks: { armored_vehicles: [0.5, 0.8], artillery: [0.7, 0.6] },
  pvo: { artillery: [0.7, 0.6], helicopters: [0.8, 0.5], aircraft: [0.8, 0.5] },
  helicopters: { pvo: [0.8, 0.5], aircraft: [0.6, 0.7] },
  aircraft: { pvo: [0.8, 0.5], helicopters: [0.6, 0.7] }
});

function roundLevel(value) {
  return Number(Math.min(1, Math.max(0, Number(value) || 0)).toFixed(4));
}

function resolveUpgradeGain(techLevel) {
  return TECH.upgradeRate * (1 - Number(techLevel || 0));
}

function resolveFamilyGain(techLevel) {
  return TECH.familyRate * (1 - Number(techLevel || 0));
}

function resolveResearchGain(techLevel, amount, quarterCost) {
  const fullAmount = TECH.researchFullShareOfQ * Number(quarterCost || 0);

  if (!(fullAmount > 0) || !(Number(amount) > 0)) {
    return 0;
  }

  return TECH.researchRate * (1 - Number(techLevel || 0)) * Math.min(1, Math.sqrt(Number(amount) / fullAmount));
}

// Iskustvo iz izrade naoruzanja koje se prodaje; zaliha bez kupaca ga ne donosi (REQ-SW-1491).
function resolveProductionGain(techLevel, buyerShare) {
  const intensity = Math.min(1, Math.max(0, Number(buyerShare) || 0) / TECH.productionFullShare);
  return TECH.productionRate * (1 - Number(techLevel || 0)) * intensity;
}

function resolveAdjacency(fromCategory, toCategory) {
  const [costMultiplier, levelShare] = ADJACENCY[fromCategory]?.[toCategory] ?? [1, 0];
  return { costMultiplier, levelShare, isAdjacent: levelShare > 0 };
}

// Raniji proizvodjac kategorije pamti deo najviseg nivoa i jeftinije se vraca (REQ-SW-291).
const REENTRY = Object.freeze({ peakShare: 0.8, costMultiplier: 0.8 });

function resolveReentry(competencies, targetCategory) {
  const own = competencies.find((competency) => competency.category === targetCategory);
  const peak = Number(own?.peakLevel ?? 0);
  if (!own || peak <= 0) return null;
  return { level: Math.max(Number(own.techLevel || 0), REENTRY.peakShare * peak), costMultiplier: REENTRY.costMultiplier, sourceCategory: targetCategory };
}

// Najbolji izvor znanja za ulazak: max(0,25; udeo * T izvora) i najmanji mnozilac troska.
function resolveCategoryEntry(competencies, targetCategory) {
  let best = { level: TECH.entryFloor, costMultiplier: 1, sourceCategory: null };
  const reentry = resolveReentry(competencies, targetCategory);
  if (reentry && reentry.level >= best.level) best = reentry;

  for (const competency of competencies) {
    if (competency.category === targetCategory || Number(competency.techLevel) <= 0) continue;
    const adjacency = resolveAdjacency(competency.category, targetCategory);
    const level = Math.max(TECH.entryFloor, adjacency.levelShare * Number(competency.techLevel));

    if (level > best.level || (level === best.level && adjacency.costMultiplier < best.costMultiplier)) {
      best = { level, costMultiplier: adjacency.costMultiplier, sourceCategory: competency.category };
    }
  }

  return { ...best, level: roundLevel(best.level) };
}

// Preostali dozvoljeni napredak u kategoriji kroz poslednja 4 poteza (projekti + istrazivanje).
function resolveRemainingGain(gains, currentTurn) {
  const recent = (gains ?? []).filter((gain) => Number(gain.turn) > Number(currentTurn) - 4);
  const used = recent.reduce((sum, gain) => sum + Number(gain.delta || 0), 0);
  return Math.max(0, TECH.capPerFourTurns - used);
}

function applyTechGain(competency, gain, currentTurn) {
  const allowed = Math.min(Math.max(0, Number(gain) || 0), resolveRemainingGain(competency.gains, currentTurn));
  const techLevel = roundLevel(Number(competency.techLevel) + allowed);
  const gains = [...(competency.gains ?? []).filter((entry) => Number(entry.turn) > Number(currentTurn) - 4)];

  if (allowed > 0) {
    gains.push({ turn: Number(currentTurn), delta: Number(allowed.toFixed(4)) });
  }

  return {
    ...competency,
    techLevel,
    peakLevel: Math.max(Number(competency.peakLevel || 0), techLevel),
    gains,
    lastActiveTurn: Number(currentTurn),
    appliedGain: Number(allowed.toFixed(4))
  };
}

// Bez proizvodnje i razvoja 8 poteza znanje opada 0,01 po potezu, najnize do 0,25; glavnoj kategoriji sa linijom
// donju granicu daje remont (REQ-SW-1490).
function resolveDecayedLevel(competency, currentTurn, floor = TECH.entryFloor) {
  const idleTurns = Number(currentTurn) - Number(competency.lastActiveTurn ?? currentTurn);
  const level = Number(competency.techLevel || 0);

  if (idleTurns < TECH.decayAfterTurns || level <= floor) {
    return level;
  }

  return roundLevel(Math.max(floor, level - TECH.decayPerTurn));
}

export {
  ADJACENCY,
  applyTechGain,
  resolveAdjacency,
  resolveCategoryEntry,
  resolveDecayedLevel,
  resolveFamilyGain,
  resolveProductionGain,
  resolveRemainingGain,
  resolveResearchGain,
  resolveUpgradeGain,
  roundLevel
};
