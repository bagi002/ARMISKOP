// Modovi igre i tabela sposobnosti (REQ-SW-570). Kod odlucuje po sposobnosti, a ne po imenu moda.
// gm             - GM sandbox: jedan covjek upravlja svim drzavama sa svim GM alatima (nekadasnji 'single').
// gm_multiplayer - igraci na mrezi dijele sve drzave izmedju sebe (nekadasnji 'multiplayer').
// single_player  - jedan igrac vodi svoju drzavu, ostale drzave vodi AI.
// multiplayer    - igraci na mrezi vode svoje drzave, ostale drzave vodi AI.
const GAME_MODE_KEYS = Object.freeze(['gm', 'gm_multiplayer', 'single_player', 'multiplayer']);
const DEFAULT_GAME_MODE = 'gm';

// Zapisi iz vremena prije cetiri moda; 'multiplayer' se ovdje NE mapira jer je danas to novi mod,
// a stare multiplayer partije jednom prepisuje migracija baze u 'gm_multiplayer'.
const LEGACY_GAME_MODE_ALIASES = Object.freeze({ single: 'gm' });

// fogOfWar (REQ-SW-616): magla rata na mapi samo u SP i MP (igrac vodi svoje drzave, bez GM alata).
// navProfile (REQ-SW-598): 'full' je pun meni partije (GM alati i administracija svijeta), 'play' je
// suzen meni igraca koji vodi svoju drzavu dok ostale vodi AI.
const MODE_CAPABILITIES = Object.freeze({
  gm: Object.freeze({
    usesSeats: false, minPlayers: 0, maxPlayers: 0, gmTools: 'all', turnTrigger: 'direct',
    battleApproval: 'modal', aiStatesWithoutPlayer: false, everyStateNeedsPlayer: false, maxStatesPerPlayer: null,
    navProfile: 'full', fogOfWar: false
  }),
  gm_multiplayer: Object.freeze({
    usesSeats: true, minPlayers: 2, maxPlayers: 8, gmTools: 'none', turnTrigger: 'ready',
    battleApproval: 'default', aiStatesWithoutPlayer: false, everyStateNeedsPlayer: true, maxStatesPerPlayer: null,
    navProfile: 'full', fogOfWar: false
  }),
  single_player: Object.freeze({
    usesSeats: true, minPlayers: 1, maxPlayers: 1, gmTools: 'none', turnTrigger: 'ready',
    battleApproval: 'default', aiStatesWithoutPlayer: true, everyStateNeedsPlayer: false, maxStatesPerPlayer: 1,
    navProfile: 'play', fogOfWar: true
  }),
  multiplayer: Object.freeze({
    usesSeats: true, minPlayers: 2, maxPlayers: 8, gmTools: 'none', turnTrigger: 'ready',
    battleApproval: 'default', aiStatesWithoutPlayer: true, everyStateNeedsPlayer: false, maxStatesPerPlayer: null,
    navProfile: 'play', fogOfWar: true
  })
});

function isGameMode(value) {
  return GAME_MODE_KEYS.includes(value);
}

// Ulaz iz API-ja: prazno -> gm, stari 'single' -> gm, poznat mod ostaje, sve ostalo je greska (null).
function parseGameMode(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_GAME_MODE;
  const mode = LEGACY_GAME_MODE_ALIASES[value] ?? value;
  return isGameMode(mode) ? mode : null;
}

// Citanje iz baze: nikad ne pada; nepoznata ili prazna vrijednost je GM sandbox.
function normalizeGameMode(value) {
  return parseGameMode(value) ?? DEFAULT_GAME_MODE;
}

function resolveModeCapabilities(mode) {
  return MODE_CAPABILITIES[normalizeGameMode(mode)];
}

export {
  DEFAULT_GAME_MODE,
  GAME_MODE_KEYS,
  LEGACY_GAME_MODE_ALIASES,
  isGameMode,
  normalizeGameMode,
  parseGameMode,
  resolveModeCapabilities
};
