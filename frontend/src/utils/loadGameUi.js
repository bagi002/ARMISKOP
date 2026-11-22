import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { resolveGameMode } from './gameModeUi.js';
import { resolveCurrentMonthName, resolveCurrentYear } from './simulationDate.js';

// Ekran "Ucitaj partiju" (REQ-SW-584, UI-03): lista partija u stilu menija i brifing izabrane partije.

function toTime(value) {
  if (!value) return 0;
  // SQLite CURRENT_TIMESTAMP je UTC bez oznake zone.
  const text = String(value);
  const parsed = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text.replace(' ', 'T')}Z`);
  return Number.isNaN(parsed) ? 0 : parsed;
}

// Najskorije igrana partija prva; partija bez poteza se racuna od kreiranja.
function sortByLastPlayed(simulations) {
  return [...(simulations ?? [])].sort((left, right) => toTime(right.lastPlayedAt ?? right.createdAt) - toTime(left.lastPlayedAt ?? left.createdAt)
    || Number(right.id) - Number(left.id));
}

function formatLastPlayed(value, now = Date.now()) {
  const time = toTime(value);
  if (!time) return 'Nepoznato';
  const minutes = Math.floor((now - time) / 60000);
  if (minutes < 1) return 'Upravo';
  if (minutes < 60) return `Prije ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Prije ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Prije ${days} ${days === 1 ? 'dan' : 'dana'}`;
  return new Date(time).toLocaleDateString('sr-RS');
}

// Zapamceno sjediste ovog racunara -> "Nastavi kao <igrac>"; u GM-u i bez sjedista samo "Ucitaj".
function resolveContinueAs(simulation, seatPlayerId) {
  if (!resolveModeCapabilities(simulation.mode).usesSeats || !seatPlayerId) return null;
  return (simulation.players ?? []).find((player) => Number(player.id) === Number(seatPlayerId)) ?? null;
}

function buildLoadGameEntry(simulation, { seatPlayerId = null, now = Date.now() } = {}) {
  const mode = resolveGameMode(simulation.mode);
  const continueAs = resolveContinueAs(simulation, seatPlayerId);
  return {
    key: String(simulation.id),
    id: Number(simulation.id),
    name: simulation.name,
    mode,
    mapLabel: simulation.mapName ?? 'Sopstvena mapa',
    turnNumber: Number(simulation.turnNumber) || 0,
    dateLabel: `${resolveCurrentMonthName(simulation.currentMonth)} ${resolveCurrentYear(simulation)}`,
    stateCount: Number(simulation.stateCount) || 0,
    lastPlayedLabel: formatLastPlayed(simulation.lastPlayedAt ?? simulation.createdAt, now),
    players: simulation.players ?? [],
    continueAs,
    actionLabel: continueAs ? `Nastavi kao ${continueAs.name}` : 'Ucitaj',
    to: `/simulations/${simulation.id}`
  };
}

function buildLoadGameEntries(simulations, { readSeat = () => null, now = Date.now() } = {}) {
  return sortByLastPlayed(simulations).map((simulation) => buildLoadGameEntry(simulation, { seatPlayerId: readSeat(simulation.id), now }));
}

// Delete pita za brisanje; Enter ucitava (Enter je u useMenuKeyboard).
function isDeleteKey({ key, targetTag, hasOpenDialog = false }) {
  if (hasOpenDialog || key !== 'Delete') return false;
  return !['INPUT', 'TEXTAREA', 'SELECT'].includes(String(targetTag ?? '').toUpperCase());
}

export { buildLoadGameEntries, buildLoadGameEntry, formatLastPlayed, isDeleteKey, sortByLastPlayed };
