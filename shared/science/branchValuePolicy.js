// Koliko državi vrijede poeni istraživanja i koju granu vrijedi istraživati (REQ-SW-1612).
import { resolveDiscount } from '../government/offers/valueRates.js';
import {
  DEFAULT_TECHNOLOGY_BRANCH, OPEN_TECHNOLOGY_BRANCHES, TECHNOLOGY_DECAY_RATE, findTechnologyBranch,
  resolveCatchUpFactor, resolveTechnologyLevel, resolveTechnologyStep
} from './technologyPolicy.js';
import { resolveSavingFactor } from './technologyEffects.js';

// Grana se mijenja tek kad je druga osjetno vrednija, da centri ne skaču iz poteza u potez.
const BRANCH_SWITCH_MARGIN = 1.2;

// EUR po potezu koje donosi sljedeći nivo grane poslije `level`; bases[grana] = iznos na koji grana djeluje, bez
// tehnologije. Grane koje štede (1 ÷ (1 + udio × nivo)) donose sa svakim nivoom manje.
function resolveBranchLevelValue(branchKey, bases = {}, level = 0) {
  const base = Math.max(0, Number(bases[branchKey]) || 0);
  if (findTechnologyBranch(branchKey)?.saves) {
    return base * (resolveSavingFactor(branchKey, level) - resolveSavingFactor(branchKey, level + 1));
  }
  return base * (findTechnologyBranch(branchKey)?.perLevel ?? 0);
}

// EUR po potezu za jedan poen istraživanja po potezu: poen zastarijeva 1 % po potezu, a korist čeka, pa vrijedi
// udio koraka sljedećeg nivoa (sa plafonom) ÷ (zastarijevanje + isti popust kao u ponudama ministara).
function resolvePointValue({ branch, points = 0, population, bestLevel = 0, bases }) {
  const level = resolveTechnologyLevel(points, population);
  const step = resolveTechnologyStep(level + 1, population);
  return (resolveCatchUpFactor(level, bestLevel) * resolveBranchLevelValue(branch, bases, level))
    / (step * (TECHNOLOGY_DECAY_RATE + resolveDiscount()));
}

// Grana za svaki centar, od najvećeg: ide tamo gdje njegovi poeni sada najviše vrijede. Poslije svakog centra
// se poeni grane uvećaju za ono što će centar održavati, pa jači plafon gura sljedeće centre u drugu granu.
// centers: [{ id, branch, research }] (research = očekivani poeni po potezu).
function chooseBranches({ centers = [], technology = {}, population, bestLevels = {}, bases = {} }) {
  const projected = Object.fromEntries(OPEN_TECHNOLOGY_BRANCHES.map(({ key }) => [key, technology[key] ?? 0]));
  const choice = new Map();
  [...centers].sort((left, right) => right.research - left.research || left.id - right.id).forEach((center) => {
    const values = OPEN_TECHNOLOGY_BRANCHES.map(({ key }) => ({
      key, value: resolvePointValue({ branch: key, points: projected[key], population, bestLevel: bestLevels[key], bases })
    })).sort((left, right) => right.value - left.value);
    const best = values[0].value > 0 ? values[0] : { key: DEFAULT_TECHNOLOGY_BRANCH, value: 0 };
    const current = values.find((entry) => entry.key === center.branch);
    // Grana koja ne donosi ništa se ne drži; inače se mijenja tek uz dovoljnu razliku.
    const keep = current && current.value > 0 && best.value < current.value * BRANCH_SWITCH_MARGIN;
    const chosen = keep ? current.key : best.key;
    choice.set(center.id, chosen);
    projected[chosen] += center.research / TECHNOLOGY_DECAY_RATE;
  });
  return choice;
}

export { BRANCH_SWITCH_MARGIN, chooseBranches, resolveBranchLevelValue, resolvePointValue };
