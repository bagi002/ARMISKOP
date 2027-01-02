import {
  addToBoard,
  createJobBoard,
  currentAttraction,
  findBestPlace,
  ownScope,
  removeFromBoard
} from './engineerJobBoard.js';
import { compareEngineerPriority, placeKeyOf } from './workplace/workplaceModel.js';
import { isKnowledgeDrainRisk, resolveKnowledgePull } from './knowledgeIndexPolicy.js';

const MIGRATION_GDP_THRESHOLD = 0.75;
const MIGRATION_MIN_TURNS_IN_STATE = 4;
const MIGRATION_MIN_ATTRACTION_RATIO = 2;
const MIGRATION_CHANCE_UNEMPLOYED = 0.25;
const MIGRATION_CHANCE_EMPLOYED = 0.1;

// Svetski prosek BDP-a po stanovniku: ukupan prihod kroz ukupno stanovnistvo drzava.
function resolveWorldGdpPerCapita(states) {
  const totals = states.reduce((sum, state) => ({
    income: sum.income + Math.max(0, Number(state.turnIncome) || 0),
    population: sum.population + Math.max(0, Number(state.population) || 0)
  }), { income: 0, population: 0 });
  return totals.population > 0 ? totals.income / totals.population : null;
}

function isBrainDrainRisk(gdpPerCapita, worldGdpPerCapita) {
  if (gdpPerCapita === null || worldGdpPerCapita === null || worldGdpPerCapita <= 0) return false;
  return gdpPerCapita < MIGRATION_GDP_THRESHOLD * worldGdpPerCapita;
}

// Drzava sa vecim BDP-om po stanovniku ili vecim indeksom znanja; ponuda se mnozi indeksom znanja cilja
// (0,75-1,5) i mora biti bar 2 x privlacnost posla kod kuce (REQ-SW-261).
// Drzave iste konfederacije (scopeOf, REQ-SW-512) nisu cilj seljenja: to je isto trziste rada.
function findMigrationTarget(board, engineer, home, states, worldKnowledge, scopeOf) {
  const homeAttraction = currentAttraction(board, engineer)?.score ?? 0;
  const homeKnowledge = home.knowledgeIndex ?? 0;
  let best = null;
  states.forEach((state) => {
    if (state.id === home.id || scopeOf(state.id) === scopeOf(home.id)) return;
    const richer = state.gdpPerCapita !== null && home.gdpPerCapita !== null && state.gdpPerCapita > home.gdpPerCapita;
    const smarter = (state.knowledgeIndex ?? 0) > homeKnowledge;
    if (!richer && !smarter) return;
    const offer = findBestPlace(board, engineer, scopeOf(state.id));
    if (!offer || offer.score <= 0) return;
    const score = offer.score * resolveKnowledgePull(state.knowledgeIndex ?? 0, worldKnowledge);
    if (score < MIGRATION_MIN_ATTRACTION_RATIO * homeAttraction) return;
    const better = !best || score > best.score
      || (score === best.score && (state.knowledgeIndex ?? 0) > (best.state.knowledgeIndex ?? 0));
    if (better) best = { state, offer, score, gain: homeAttraction > 0 ? score / homeAttraction : null };
  });
  return best;
}

// Inzenjer razmislja o seljenju kad je drzava ispod 75% svetskog BDP-a po stanovniku ili ispod 50% svetskog indeksa znanja.
function isHomeAtRisk(home, worldGdpPerCapita, worldKnowledge) {
  return isBrainDrainRisk(home.gdpPerCapita, worldGdpPerCapita)
    || (worldKnowledge !== null && worldKnowledge !== undefined && isKnowledgeDrainRisk(home.knowledgeIndex ?? 0, worldKnowledge));
}

// engineers: posle kruga zaposljavanja (sa arrivedStateTurn); states: [{ id, gdpPerCapita, knowledgeIndex }].
// emigrationFactors (opciono): Map(stateId -> mnozilac sanse odlaska), npr. Cuvar kadrova u vladi (REQ-SW-308).
// Vraća [{ engineerId, fromStateId, toStateId, fromKey, toKey, offer, gain }].
function planEngineerMigration({
  engineers, places, states, worldGdpPerCapita, worldKnowledge = null, turnNumber, random, emigrationFactors = null, scopeOf = ownScope
}) {
  const board = createJobBoard(places, engineers, scopeOf);
  const stateById = new Map(states.map((state) => [state.id, state]));
  const moves = [];
  [...engineers].sort(compareEngineerPriority).forEach((original) => {
    const home = stateById.get(original.workStateId);
    if (!home || !isHomeAtRisk(home, worldGdpPerCapita, worldKnowledge)) return;
    if (turnNumber - original.arrivedStateTurn < MIGRATION_MIN_TURNS_IN_STATE) return;
    const target = findMigrationTarget(board, original, home, states, worldKnowledge, scopeOf);
    if (!target) return;
    const fromKey = placeKeyOf(original);
    const baseChance = fromKey === null ? MIGRATION_CHANCE_UNEMPLOYED : MIGRATION_CHANCE_EMPLOYED;
    const chance = baseChance * (emigrationFactors?.get(home.id) ?? 1);
    if (random() >= chance) return;
    const toKey = target.offer.place.key;
    if (fromKey !== null) removeFromBoard(board, original, fromKey);
    addToBoard(board, original, toKey);
    moves.push({
      engineerId: original.id,
      fromStateId: home.id,
      toStateId: target.offer.place.stateId,
      fromKey,
      toKey,
      offer: target.offer,
      gain: target.gain
    });
  });
  return moves;
}

export {
  MIGRATION_CHANCE_EMPLOYED,
  MIGRATION_CHANCE_UNEMPLOYED,
  MIGRATION_GDP_THRESHOLD,
  MIGRATION_MIN_ATTRACTION_RATIO,
  MIGRATION_MIN_TURNS_IN_STATE,
  isBrainDrainRisk,
  isHomeAtRisk,
  planEngineerMigration,
  resolveWorldGdpPerCapita
};
