// Kraj rata bez poraza (REQ-SW-472, REQ-SW-473): pat pozicija, iscrpljenost, ponuda pobjednika i izbor
// protivnika kome ide ponuda (REQ-SW-420). Ciste funkcije.
const STALEMATE_CHANGE_PERCENT = 1;
const VICTORY_REPARATIONS_TURNS = 8;
const OFFER_COOLDOWN_TURNS = 3;

function round(value) {
  return Math.round(value * 10) / 10;
}

// Teritorija u zadnjem upisanom potezu do turnNumber; history je rastuce po potezu.
function territoryBefore(history, turnNumber) {
  const before = history.filter((entry) => entry.turnNumber <= turnNumber);
  return before.length ? before[before.length - 1].territory : null;
}

// input = { history, warStartTurn, turnNumber }; vraca { stalled, reason }.
// Iscrpljenost: rat traje bar exhaustionTurns; pat: teritorija se za stalemateTurns poteza promijenila najvise 1%.
function assessStalemate({ history, warStartTurn, turnNumber }, params) {
  const duration = turnNumber - warStartTurn;
  if (params.exhaustionTurns > 0 && duration >= params.exhaustionTurns) {
    return { stalled: true, reason: `rat traje ${duration} poteza (iscrpljenost od ${params.exhaustionTurns})` };
  }
  if (params.stalemateTurns <= 0) return { stalled: false, reason: 'pat pozicija nije ukljucena' };
  if (duration < params.stalemateTurns) return { stalled: false, reason: `rat traje tek ${duration} poteza` };
  const now = history[history.length - 1]?.territory ?? null;
  const past = territoryBefore(history, turnNumber - params.stalemateTurns);
  if (now === null || past === null || past <= 0) return { stalled: false, reason: 'nema istorije teritorije' };
  const change = (Math.abs(now - past) / past) * 100;
  if (change > STALEMATE_CHANGE_PERCENT) {
    return { stalled: false, reason: `teritorija promijenjena ${round(change)}% za ${params.stalemateTurns} poteza` };
  }
  return { stalled: true, reason: `front miruje ${params.stalemateTurns} poteza (promjena teritorije ${round(change)}%)` };
}

// opponent = assessWar protivnika; weHold = celije protivnika koje drzimo; weLost = i mi gubimo rat.
function assessVictory({ opponent, weHold, weLost }, params) {
  if (!params.offerVictoryPeace) return { victory: false, reason: 'ponuda pobjednika nije ukljucena' };
  if (weLost) return { victory: false, reason: 'i sami gubimo rat' };
  if (weHold <= 0) return { victory: false, reason: 'ne drzimo teritoriju protivnika' };
  if (!opponent.lost) return { victory: false, reason: 'protivnik jos ne gubi rat' };
  return { victory: true, reason: `protivnik gubi rat (${opponent.reasons.join('; ')}), drzimo ${weHold} njegovih celija` };
}

function buildVictoryTerms(params) {
  return {
    template: 'keep_occupied',
    ceasefireTurns: params.ceasefireTurns,
    reparationsPercent: params.victoryReparationsPercent,
    reparationsTurns: VICTORY_REPARATIONS_TURNS
  };
}

function buildStalemateTerms(params) {
  return { template: 'ceasefire', ceasefireTurns: params.ceasefireTurns, reparationsPercent: 0, reparationsTurns: 0 };
}

// opponents: [{ stateId, weHold, theyHold, points }]. Gubitnik i pat nude onome ko drzi najvise nasih celija,
// pa najjacem; pobjednik onome cije celije drzimo najvise.
function pickPeaceTarget(opponents, kind) {
  const sorted = [...opponents].sort((left, right) => (kind === 'victory'
    ? right.weHold - left.weHold
    : right.theyHold - left.theyHold) || right.points - left.points || left.stateId - right.stateId);
  return sorted[0] ?? null;
}

// Posle odbijene ili istekle ponude pata ili pobjednika drzava ceka OFFER_COOLDOWN_TURNS poteza.
// offers: odluke peace_offer [{ createdTurn, payload: { warId, fromStateId } }].
function isOfferCoolingDown(offers, { warId, fromStateId, turnNumber }) {
  return offers.some((offer) => Number(offer.payload?.warId) === Number(warId)
    && Number(offer.payload?.fromStateId) === Number(fromStateId)
    && offer.createdTurn > turnNumber - OFFER_COOLDOWN_TURNS);
}

export {
  OFFER_COOLDOWN_TURNS,
  STALEMATE_CHANGE_PERCENT,
  VICTORY_REPARATIONS_TURNS,
  assessStalemate,
  assessVictory,
  buildStalemateTerms,
  buildVictoryTerms,
  isOfferCoolingDown,
  pickPeaceTarget
};
