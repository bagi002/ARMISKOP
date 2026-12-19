import { normalizeGameMode } from '../../../shared/game/gameModes.js';

// Prikaz cetiri moda igre (REQ-SW-569, REQ-SW-570, REQ-SW-961). Pravila modova su u shared/game/gameModes.js.
// `tone` je boja cipa moda (Chip) na listi partija i Stabu (REQ-SW-584).
// `isAvailable` kaze da li nova igra (REQ-SW-579) umije da kreira taj mod; `isBeta` su modovi sa AI drzavama (US-11, US-13).
const GAME_MODES = Object.freeze([
  {
    key: 'single_player',
    title: 'Samostalna igra',
    players: '1 igrač',
    tone: 'green',
    // REQ-SW-604: bez AI oznaka u copy-ju za igraca; mehanika ostalih drzava ostaje ista.
    summary: 'Vodiš jednu državu na ovom računaru; ostale države vode njihove vlade.',
    isAvailable: true,
    isBeta: true
  },
  {
    key: 'multiplayer',
    title: 'Mrežna igra',
    players: '2–8 igrača',
    tone: 'ai',
    summary: 'Više igrača na istoj mreži vodi svoje države; ostale države vode njihove vlade.',
    isAvailable: true,
    isBeta: true
  },
  {
    key: 'gm',
    title: 'GM',
    players: '1 igrač',
    tone: 'gold',
    summary: 'Pun sandbox: upravljaš svim državama, mapom, pravilima bitaka i kompanijama.',
    isAvailable: false
  },
  {
    key: 'gm_multiplayer',
    title: 'GM multiplayer',
    players: '2–8 igrača na mreži',
    tone: 'blue',
    summary: 'Igrači na mreži dijele sve države između sebe; potez kreće kad su svi spremni.',
    isAvailable: false
  }
]);

function resolveGameMode(mode) {
  const key = normalizeGameMode(mode);
  return GAME_MODES.find((entry) => entry.key === key);
}

function isGameModeAvailable(mode) {
  return Boolean(mode?.isAvailable);
}

function buildNewGamePath(modeKey) {
  return `/simulations/new?mode=${encodeURIComponent(modeKey)}`;
}

// Samo dostupan mod iz URL-a preskace izbor u carobnjaku.
function resolveCreationModeFromQuery(value) {
  const mode = GAME_MODES.find((entry) => entry.key === value);
  return isGameModeAvailable(mode) ? mode.key : null;
}

// Poruka koraka "Način igre" kad ?mode= nije dostupan (REQ-SW-961): pauziran GM ili nepoznata vrijednost
// nikad ne biraju mod tiho; igrač bira samostalnu ili mrežnu igru.
function describeQueryModeNotice(value) {
  if (!value || resolveCreationModeFromQuery(value)) return '';
  const known = GAME_MODES.find((entry) => entry.key === value);
  const reason = known ? `„${known.title}“ je pauziran i zasad se ne može pokrenuti.` : 'Traženi način igre ne postoji.';
  return `${reason} Izaberi samostalnu ili mrežnu igru.`;
}

export { GAME_MODES, buildNewGamePath, describeQueryModeNotice, isGameModeAvailable, resolveCreationModeFromQuery, resolveGameMode };
