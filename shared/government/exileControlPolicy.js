// Ko vodi novu vladu u egzilu (REQ-SW-706): jednu od dvije drzave uvijek vodi AI.
// control: 'ai' (podrazumijevano) - pokret vodi AI, igrac ostaje na svojoj drzavi;
//          'player' - igrac prelazi na pokret, a njegova drzava (sponzor) prelazi na AI.
const EXILE_CONTROL = Object.freeze({ AI: 'ai', PLAYER: 'player' });

function resolveExileControl({ control = EXILE_CONTROL.AI, sponsorPlayerId = null } = {}) {
  const player = sponsorPlayerId == null ? null : Number(sponsorPlayerId);
  if (control === EXILE_CONTROL.PLAYER && player !== null) {
    return { movementPlayerId: player, sponsorPlayerId: null, movementAi: false, sponsorAi: true, mode: EXILE_CONTROL.PLAYER };
  }
  return { movementPlayerId: null, sponsorPlayerId: player, movementAi: true, sponsorAi: false, mode: EXILE_CONTROL.AI };
}

function readExileControl(value) {
  return value === EXILE_CONTROL.PLAYER ? EXILE_CONTROL.PLAYER : EXILE_CONTROL.AI;
}

export { EXILE_CONTROL, readExileControl, resolveExileControl };
