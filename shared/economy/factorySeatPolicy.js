// Mjesta za inženjere u fabrici (REQ-SW-1636): 1 + nivo. U započetoj partiji prelaz traje 8 poteza od prvog obračuna po
// novim pravilima: ko je preko limita ostaje, ali se preko limita niko novi ne prima.
const FACTORY_SEAT_TRANSITION_TURNS = 8;

function resolveFactorySeatLimit(level) {
  return 1 + Math.max(1, Math.floor(Number(level) || 1));
}

function isFactorySeatTransition(startTurn, turnNumber) {
  if (startTurn === null || startTurn === undefined) return true;
  return Number(turnNumber) - Number(startTurn) < FACTORY_SEAT_TRANSITION_TURNS;
}

// occupied: koliko inženjera je sada u fabrici.
function resolveFactoryEngineerSeats({ level, occupied = 0, startTurn = null, turnNumber = 0 }) {
  const limit = resolveFactorySeatLimit(level);
  return isFactorySeatTransition(startTurn, turnNumber) ? Math.max(limit, Number(occupied) || 0) : limit;
}

export { FACTORY_SEAT_TRANSITION_TURNS, isFactorySeatTransition, resolveFactoryEngineerSeats, resolveFactorySeatLimit };
