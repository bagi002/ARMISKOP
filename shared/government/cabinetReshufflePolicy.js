const CABINET_RESHUFFLE_MIN_REPLACEMENTS = 2;
const CABINET_RESHUFFLE_INTERVAL = 8;

function nextCabinetReshuffleTurn(lastTurn) {
  return lastTurn == null ? null : lastTurn + CABINET_RESHUFFLE_INTERVAL;
}

export { CABINET_RESHUFFLE_MIN_REPLACEMENTS, nextCabinetReshuffleTurn };
