import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { readActiveState, resolveActiveState } from './activeStateUi.js';
import { resolveGameMode } from './gameModeUi.js';
import { resolveCurrentMonthName, resolveCurrentYear } from './simulationDate.js';

// Ekran "Učitaj partiju" (REQ-SW-584, UI-03; raspored lista–pregled REQ-SW-960): stavke biblioteke partija.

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

// Zapamćeno sjedište ovog računara -> "Nastavi kao <igrač>" (REQ-SW-584). Bez sjedišta (REQ-SW-960): SP "Nastavi",
// MP i GM "Uđi u partiju"; izbor igrača i preuzimanje sjedišta ostaju u postojećem toku partije.
function resolveContinueAs(simulation, seatPlayerId) {
  if (!resolveModeCapabilities(simulation.mode).usesSeats || !seatPlayerId) return null;
  return (simulation.players ?? []).find((player) => Number(player.id) === Number(seatPlayerId)) ?? null;
}

// Moja država u spisku (REQ-SW-1460): ona koju je igrač posljednju vodio, inače prva. Igrač Mrežne igre se zna tek sa
// sjedištem. Stara partija bez tih podataka i GM nemaju državu (null).
function resolveMyState(simulation, continueAs) {
  const players = simulation.players ?? [];
  const player = continueAs ?? (simulation.mode === 'single_player' && players.length === 1 ? players[0] : null);
  return resolveActiveState({ pathname: '', storedId: readActiveState(simulation.id), ownedStates: player?.states });
}

function resolveActionLabel(mode, continueAs) {
  if (mode.key === 'single_player') return 'Nastavi';
  return continueAs ? `Nastavi kao ${continueAs.name}` : 'Uđi u partiju';
}

function buildLoadGameEntry(simulation, { seatPlayerId = null, now = Date.now() } = {}) {
  const mode = resolveGameMode(simulation.mode);
  const continueAs = resolveContinueAs(simulation, seatPlayerId);
  return {
    key: String(simulation.id),
    id: Number(simulation.id),
    name: simulation.name,
    mode,
    mapName: simulation.mapName ?? null,
    mapLabel: simulation.mapName ?? 'Sopstvena mapa',
    turnNumber: Number(simulation.turnNumber) || 0,
    dateLabel: `${resolveCurrentMonthName(simulation.currentMonth)} ${resolveCurrentYear(simulation)}`,
    stateCount: Number(simulation.stateCount) || 0,
    lastPlayedLabel: formatLastPlayed(simulation.lastPlayedAt ?? simulation.createdAt, now),
    players: simulation.players ?? [],
    continueAs,
    myState: resolveMyState(simulation, continueAs),
    actionLabel: resolveActionLabel(mode, continueAs),
    to: `/simulations/${simulation.id}`
  };
}

function buildLoadGameEntries(simulations, { readSeat = () => null, now = Date.now() } = {}) {
  return sortByLastPlayed(simulations).map((simulation) => buildLoadGameEntry(simulation, { seatPlayerId: readSeat(simulation.id), now }));
}

// Delete pita za brisanje; Enter otvara izabranu stavku (LibraryList / useMenuKeyboard).
function isDeleteKey({ key, targetTag, hasOpenDialog = false }) {
  if (hasOpenDialog || key !== 'Delete') return false;
  return !['INPUT', 'TEXTAREA', 'SELECT'].includes(String(targetTag ?? '').toUpperCase());
}

export { buildLoadGameEntries, buildLoadGameEntry, formatLastPlayed, isDeleteKey, sortByLastPlayed };
