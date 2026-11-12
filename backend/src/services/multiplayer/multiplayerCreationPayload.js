const SIMULATION_MODES = ['single', 'multiplayer'];
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const PLAYER_COLORS = ['#4f8cff', '#e5534b', '#57ab5a', '#d29922', '#a371f7', '#39c5cf', '#db61a2', '#c69026'];

function normalizePlayers(rawPlayers) {
  if (!Array.isArray(rawPlayers) || rawPlayers.length < MIN_PLAYERS || rawPlayers.length > MAX_PLAYERS) {
    throw new Error(`Multiplayer simulacija mora imati izmedju ${MIN_PLAYERS} i ${MAX_PLAYERS} igraca.`);
  }
  const names = new Set();
  return rawPlayers.map((player, index) => {
    const name = String(player?.name ?? '').trim();
    if (!name) throw new Error(`Igrac ${index + 1} mora imati ime.`);
    if (names.has(name.toLowerCase())) throw new Error(`Ime igraca "${name}" se ponavlja.`);
    names.add(name.toLowerCase());
    return { name, color: player?.color || PLAYER_COLORS[index % PLAYER_COLORS.length], seatOrder: index };
  });
}

function resolveStatePlayerIndexes(rawStates, playerCount) {
  return rawStates.map((state, index) => {
    const playerIndex = Number(state?.playerIndex);
    if (!Number.isInteger(playerIndex) || playerIndex < 0 || playerIndex >= playerCount) {
      throw new Error(`Drzava ${state?.name || index + 1} mora biti dodeljena jednom igracu.`);
    }
    return playerIndex;
  });
}

function ensureEveryPlayerHasState(playerIndexes, players) {
  const used = new Set(playerIndexes);
  const idle = players.find((_player, index) => !used.has(index));
  if (idle) throw new Error(`Igrac "${idle.name}" nema nijednu drzavu.`);
}

// Obicna simulacija ostaje bez igraca; multiplayer trazi igrace i igraca za svaku drzavu.
function normalizeMultiplayerCreation(payload) {
  const mode = payload.mode ?? 'single';
  if (!SIMULATION_MODES.includes(mode)) throw new Error('Tip simulacije nije podrzan.');
  if (mode === 'single') return { mode, players: [], statePlayerIndexes: [] };
  const players = normalizePlayers(payload.players);
  const statePlayerIndexes = resolveStatePlayerIndexes(payload.states, players.length);
  ensureEveryPlayerHasState(statePlayerIndexes, players);
  return { mode, players, statePlayerIndexes };
}

export { normalizeMultiplayerCreation, PLAYER_COLORS };
