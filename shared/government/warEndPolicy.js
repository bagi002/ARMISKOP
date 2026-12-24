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

// input = { history, warStartTurn, turnNumber }; vraca { stalled, exhausted, reason }.
// Iscrpljenost: rat traje bar exhaustionTurns; pat: teritorija se za stalemateTurns poteza promijenila najvise 1%.
function assessStalemate({ history, warStartTurn, turnNumber }, params) {
  const duration = turnNumber - warStartTurn;
  if (params.exhaustionTurns > 0 && duration >= params.exhaustionTurns) {
    return {
      stalled: true,
      exhausted: true,
      reason: `rat traje ${duration} poteza (iscrpljenost od ${params.exhaustionTurns})`
    };
  }
  if (params.stalemateTurns <= 0) return { stalled: false, exhausted: false, reason: 'pat pozicija nije uključena' };
  if (duration < params.stalemateTurns) {
    return { stalled: false, exhausted: false, reason: `rat traje tek ${duration} poteza` };
  }
  const now = history[history.length - 1]?.territory ?? null;
  const past = territoryBefore(history, turnNumber - params.stalemateTurns);
  if (now === null || past === null || past <= 0) {
    return { stalled: false, exhausted: false, reason: 'nema istorije teritorije' };
  }
  const change = (Math.abs(now - past) / past) * 100;
  if (change > STALEMATE_CHANGE_PERCENT) {
    return {
      stalled: false,
      exhausted: false,
      reason: `teritorija promijenjena ${round(change)}% za ${params.stalemateTurns} poteza`
    };
  }
  return {
    stalled: true,
    exhausted: false,
    reason: `front miruje ${params.stalemateTurns} poteza (promjena teritorije ${round(change)}%)`
  };
}

// opponent = assessWar protivnika; weHold = celije protivnika koje drzimo; weLost = i mi gubimo rat.
function assessVictory({ opponent, weHold, weLost }, params) {
  if (!params.offerVictoryPeace) return { victory: false, reason: 'ponuda pobjednika nije uključena' };
  if (weLost) return { victory: false, reason: 'i sami gubimo rat' };
  if (weHold <= 0) return { victory: false, reason: 'ne držimo teritoriju protivnika' };
  if (!opponent.lost) return { victory: false, reason: 'protivnik još ne gubi rat' };
  return { victory: true, reason: `protivnik gubi rat (${opponent.reasons.join('; ')}), držimo ${weHold} njegovih ćelija` };
}

function buildVictoryTerms(params) {
  return {
    template: 'keep_occupied',
    ceasefireTurns: params.ceasefireTurns,
    reparationsPercent: params.victoryReparationsPercent,
    reparationsTurns: VICTORY_REPARATIONS_TURNS,
    // Pobjednik trazi; gubitnik (primalac) placa (REQ-SW-548).
    reparationsPayer: 'receiver'
  };
}

// Pat: prednost → keep_occupied + reparacije od gubitnika; iscrpljenost iza → ustupak keep_occupied
// bez reparacija da se AI-AI rat zavrsi (REQ-SW-545, REQ-SW-548).
// Vojna nadmoc uz bar neku okupaciju takodje traži keep_occupied (REQ-SW-565).
function buildStalemateTerms(params, occupation = {}, { exhausted = false, ourPoints = 0, theirPoints = 0 } = {}) {
  const weHold = Math.max(0, Number(occupation.weHold) || 0);
  const theyHold = Math.max(0, Number(occupation.theyHold) || 0);
  const forceLead = Number(ourPoints) > 0 && Number(ourPoints) >= Math.max(1, Number(theirPoints)) * 1.25;
  if (exhausted && weHold < theyHold) {
    return {
      template: 'keep_occupied',
      ceasefireTurns: params.ceasefireTurns,
      reparationsPercent: 0,
      reparationsTurns: 0,
      reparationsPayer: 'sender'
    };
  }
  if (weHold > theyHold || (forceLead && weHold > 0 && weHold >= theyHold)) {
    return {
      template: 'keep_occupied',
      ceasefireTurns: params.ceasefireTurns,
      reparationsPercent: Math.max(0, Math.round((Number(params.victoryReparationsPercent) || 0) / 2)),
      reparationsTurns: VICTORY_REPARATIONS_TURNS,
      reparationsPayer: 'receiver'
    };
  }
  return {
    template: 'ceasefire',
    ceasefireTurns: params.ceasefireTurns,
    reparationsPercent: 0,
    reparationsTurns: 0,
    reparationsPayer: 'sender'
  };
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
