import { parseGameMode, resolveModeCapabilities } from '../../../../shared/game/gameModes.js';

const PLAYER_COLORS = ['#4f8cff', '#e5534b', '#57ab5a', '#d29922', '#a371f7', '#39c5cf', '#db61a2', '#c69026'];

// Broj igraca se provjerava po sposobnosti moda (REQ-SW-570).
function normalizePlayers(rawPlayers, capabilities) {
  const { minPlayers, maxPlayers } = capabilities;
  if (!Array.isArray(rawPlayers) || rawPlayers.length < minPlayers || rawPlayers.length > maxPlayers) {
    const range = minPlayers === maxPlayers ? `tačno ${minPlayers}` : `između ${minPlayers} i ${maxPlayers}`;
    throw new Error(`Ovaj mod igre mora imati ${range} igrača.`);
  }
  const names = new Set();
  return rawPlayers.map((player, index) => {
    const name = String(player?.name ?? '').trim();
    if (!name) throw new Error(`Igrač ${index + 1} mora imati ime.`);
    if (names.has(name.toLowerCase())) throw new Error(`Ime igrača "${name}" se ponavlja.`);
    names.add(name.toLowerCase());
    return { name, color: player?.color || PLAYER_COLORS[index % PLAYER_COLORS.length], seatOrder: index };
  });
}

// Drzava bez igraca je dozvoljena samo u modovima sa AI drzavama; vrijednost null znaci "AI drzava".
function resolveStatePlayerIndexes(rawStates, playerCount, capabilities) {
  return rawStates.map((state, index) => {
    const raw = state?.playerIndex;
    const isMissing = raw === undefined || raw === null || raw === '';
    if (isMissing && !capabilities.everyStateNeedsPlayer) return null;
    const playerIndex = Number(raw);
    if (!Number.isInteger(playerIndex) || playerIndex < 0 || playerIndex >= playerCount) {
      throw new Error(`Država ${state?.name || index + 1} mora biti dodijeljena jednom igraču.`);
    }
    return playerIndex;
  });
}

function ensureEveryPlayerHasState(playerIndexes, players) {
  const used = new Set(playerIndexes);
  const idle = players.find((_player, index) => !used.has(index));
  if (idle) throw new Error(`Igrač "${idle.name}" nema nijednu državu.`);
}

function playerIndexesFromOwnership(ownershipByKey) {
  return Object.values(ownershipByKey ?? {}).filter((value) => Number.isInteger(value));
}

// GM partija ostaje bez igraca; modovi sa sjedistima traze igrace i, po sposobnosti, igraca za svaku drzavu.
function normalizeMultiplayerCreation(payload) {
  const mode = parseGameMode(payload.mode);
  if (!mode) throw new Error('Mod igre nije podržan.');
  const capabilities = resolveModeCapabilities(mode);
  if (!capabilities.usesSeats) return { mode, players: [], statePlayerIndexes: [] };
  const players = normalizePlayers(payload.players, capabilities);
  const statePlayerIndexes = resolveStatePlayerIndexes(payload.states, players.length, capabilities);
  // ownershipByKey moze dati republiku umjesto KF (REQ-SW-612); tada top-level indeks nije dovoljan.
  const ownedIndexes = payload.ownershipByKey
    ? playerIndexesFromOwnership(payload.ownershipByKey)
    : statePlayerIndexes;
  ensureEveryPlayerHasState(ownedIndexes, players);
  return { mode, players, statePlayerIndexes };
}

export { normalizeMultiplayerCreation, PLAYER_COLORS };
