// Učinci grana koje štede (REQ-SW-1695): gradnja, energetika, medicina i vojna tehnika, na jednom mjestu.
// Svaki je množilac 1 ÷ (1 + udio × nivo): svaki nivo donosi manje od prethodnog i nikad ne dolazi do nule.
// Industrija i računarstvo dižu prihod i računaju se preko resolveTechnologyFactor.
import { findTechnologyBranch } from './technologyPolicy.js';

function resolveSavingFactor(branchKey, level) {
  const perLevel = findTechnologyBranch(branchKey)?.perLevel ?? 0;
  return 1 / (1 + perLevel * Math.max(0, Math.floor(Number(level) || 0)));
}

// levels: { grana: nivo }.
function resolveTechnologyEffects(levels = {}) {
  return Object.freeze({
    // Cijena infrastrukture i nove fabrike.
    constructionCostFactor: resolveSavingFactor('construction', levels.construction),
    // Pad nivoa fabrika, naučnih centara i razvojnih kompanija.
    decayFactor: resolveSavingFactor('energy', levels.energy),
    // Smrtnost.
    mortalityFactor: resolveSavingFactor('medicine', levels.medicine),
    // Održavanje i modernizacija vojske.
    armyCostFactor: resolveSavingFactor('military', levels.military)
  });
}

const NEUTRAL_TECHNOLOGY_EFFECTS = resolveTechnologyEffects();

// Umanjenje pada XP-a koje već daju inženjeri i vlada, zajedno sa energetikom.
function combineDecayReduction(reduction = 0, decayFactor = 1) {
  return 1 - (1 - Math.max(0, Math.min(1, Number(reduction) || 0))) * decayFactor;
}

export { NEUTRAL_TECHNOLOGY_EFFECTS, combineDecayReduction, resolveSavingFactor, resolveTechnologyEffects };
