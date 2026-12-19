import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const PLAYER_COLORS = ['#4f8cff', '#e5534b', '#57ab5a', '#d29922', '#a371f7', '#39c5cf', '#db61a2', '#c69026'];

function createPlayerDraft(index) {
  return { name: `Igrač ${index + 1}`, color: PLAYER_COLORS[index % PLAYER_COLORS.length] };
}

function createInitialPlayers() {
  return [createPlayerDraft(0), createPlayerDraft(1)];
}

// Posle brisanja igraca drzave tog igraca ostaju bez vlasnika, a kasniji igraci se pomeraju za jedno mesto.
function remapStatePlayers(states, removedIndex) {
  return states.map((state) => {
    if (!Number.isInteger(state.playerIndex)) return state;
    if (state.playerIndex === removedIndex) return { ...state, playerIndex: null };
    return state.playerIndex > removedIndex ? { ...state, playerIndex: state.playerIndex - 1 } : state;
  });
}

function validateMultiplayerCreation(mode, players, statesForSubmit) {
  const capabilities = resolveModeCapabilities(mode);
  if (!capabilities.usesSeats) return '';
  if (players.length < capabilities.minPlayers) return `Ovaj mod igre traži bar ${capabilities.minPlayers} igrača.`;
  if (players.length > capabilities.maxPlayers) return `Ovaj mod igre dozvoljava najviše ${capabilities.maxPlayers} igrača.`;
  const names = players.map((player) => player.name.trim().toLowerCase());
  if (names.some((name) => !name)) return 'Svaki igrač mora imati ime.';
  if (new Set(names).size !== names.length) return 'Imena igrača moraju biti različita.';
  const unassigned = capabilities.everyStateNeedsPlayer
    ? statesForSubmit.find((state) => !Number.isInteger(state.playerIndex) || state.playerIndex >= players.length)
    : null;
  if (unassigned) return `Država "${unassigned.name || 'bez naziva'}" nije dodijeljena nijednom igraču.`;
  const idle = players.find((_player, index) => !statesForSubmit.some((state) => state.playerIndex === index));
  return idle ? `Igrač "${idle.name}" nema nijednu državu.` : '';
}

// Mod se uvijek salje (REQ-SW-570); igraci samo za modove sa sjedistima.
function buildMultiplayerPayload(mode, players) {
  if (!resolveModeCapabilities(mode).usesSeats) return { mode: 'gm' };
  return { mode, players: players.map((player) => ({ name: player.name.trim(), color: player.color })) };
}

export {
  MAX_PLAYERS,
  MIN_PLAYERS,
  buildMultiplayerPayload,
  createInitialPlayers,
  createPlayerDraft,
  remapStatePlayers,
  validateMultiplayerCreation
};
