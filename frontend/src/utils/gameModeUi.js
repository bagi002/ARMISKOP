import { normalizeGameMode } from '../../../shared/game/gameModes.js';

// Prikaz cetiri moda igre (REQ-SW-569, REQ-SW-570). Pravila modova su u shared/game/gameModes.js.
// `tone` je boja cipa moda (Chip) na listi partija i Stabu (REQ-SW-584).
// `isAvailable` kaze da li nova igra (REQ-SW-579) umije da kreira taj mod; `isBeta` su modovi sa AI drzavama (US-11, US-13).
const GAME_MODES = Object.freeze([
  {
    key: 'gm',
    title: 'GM',
    players: '1 igrac',
    tone: 'gold',
    summary: 'Pun sandbox: upravljas svim drzavama, mapom, pravilima bitaka i kompanijama.',
    isAvailable: true
  },
  {
    key: 'gm_multiplayer',
    title: 'GM multiplayer',
    players: '2-8 igraca na mrezi',
    tone: 'blue',
    summary: 'Igraci na mrezi dijele sve drzave izmedju sebe; potez krece kada su svi spremni.',
    isAvailable: true
  },
  {
    key: 'single_player',
    title: 'Single player',
    players: '1 igrac',
    tone: 'green',
    // REQ-SW-604: bez AI oznaka u copy-ju za igraca; mehanika ostalih drzava ostaje ista.
    summary: 'Vodis jednu drzavu bez GM alata; ostale drzave vode svoje vlade.',
    isAvailable: true,
    isBeta: true
  },
  {
    key: 'multiplayer',
    title: 'Multiplayer',
    players: '2-8 igraca',
    tone: 'ai',
    summary: 'Igraci na mrezi vode svoje drzave; ostale drzave vode svoje vlade.',
    isAvailable: true,
    isBeta: true
  }
]);

function resolveGameMode(mode) {
  const key = normalizeGameMode(mode);
  return GAME_MODES.find((entry) => entry.key === key) ?? GAME_MODES[0];
}

function isGameModeAvailable(mode) {
  return Boolean(mode?.isAvailable);
}

function buildNewGamePath(modeKey) {
  return `/simulations/new?mode=${encodeURIComponent(modeKey)}`;
}

// ?mode= sa pocetne stranice -> pocetni mod wizarda; nepoznat ili jos nedostupan mod ostaje GM.
function resolveCreationModeFromQuery(value) {
  const mode = GAME_MODES.find((entry) => entry.key === value);
  return mode?.isAvailable ? mode.key : 'gm';
}

export { GAME_MODES, buildNewGamePath, isGameModeAvailable, resolveCreationModeFromQuery, resolveGameMode };
