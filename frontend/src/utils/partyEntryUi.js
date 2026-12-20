import { isLoopbackHost } from '../../../shared/game/lanAddress.js';
import { needsLobby } from '../../../shared/game/lobbyStatus.js';
import { hasEnteredLobby } from './lobbyEntryUi.js';

// Ulaz u partiju prije okvira (REQ-SW-962): faza odlučuje da li se vidi ulazni ekran ili igra.
const ENTRY_TITLE_ID = 'party-entry-title';
const ASKS_PLAYER = new Set(['load-failed', 'claim-failed', 'seats', 'lobby']);

function resolveEntryPhase(multiplayer, isEntered = hasEnteredLobby) {
  if (multiplayer.isLoading) return multiplayer.loadError ? 'load-failed' : 'loading';
  if (!multiplayer.usesSeats) return 'game';
  if (!multiplayer.player) {
    if (!multiplayer.autoSeat) return 'seats';
    return multiplayer.autoSeatError || multiplayer.lostSeat ? 'claim-failed' : 'claim';
  }
  if (needsLobby(multiplayer) && !isEntered(multiplayer.simulationId, multiplayer.player.id)) return 'lobby';
  return 'game';
}

// Fokus pri promjeni faze: ekran koji nešto traži od igrača dobija naslov, a igra sadržaj, ali samo poslije takvog
// ekrana. Automatski ulazak (SP, GM) ne pomjera fokus, pa je prvi Tab i dalje "Preskoči na sadržaj".
function resolveEntryFocus(previous, next) {
  if (previous === next || !previous) return null;
  if (ASKS_PLAYER.has(next)) return ENTRY_TITLE_ID;
  return next === 'game' && ASKS_PLAYER.has(previous) ? 'gs-content' : null;
}

function describeEntryError(error) {
  if (error instanceof TypeError) return 'Nema veze sa računarom koji je pokrenuo igru.';
  if (error?.status === 404) return 'Ovo mjesto više ne postoji u partiji.';
  return error?.message || 'Nepoznata greška.';
}

function formatElapsed(seconds) {
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h`;
  const days = Math.floor(seconds / 86400);
  return `${days} ${days % 10 === 1 && days % 100 !== 11 ? 'dan' : 'dana'}`;
}

function describeStates(states) {
  return states?.length ? states.map((state) => state.name).join(', ') : 'Bez države';
}

const SEAT_VIEWS = Object.freeze({
  mine: { label: 'Tvoje mjesto', tone: 'gold', action: 'Nastavi' },
  busy: { label: 'Zauzeto', tone: 'red', action: 'Preuzmi mjesto' },
  free: { label: 'Slobodno', tone: 'green', action: 'Uđi' }
});

function describeSeatPresence({ state, secondsAgo }) {
  if (state === 'mine') return 'Na ovom računaru';
  if (state === 'busy') return `Na mreži na drugom računaru · javljanje prije ${formatElapsed(secondsAgo ?? 0)}`;
  return secondsAgo === null || secondsAgo === undefined ? 'Nije na mreži' : `Nije na mreži · posljednji put prije ${formatElapsed(secondsAgo)}`;
}

// Red izbora igrača: stanje mjesta, prisustvo i radnja su odvojeni. Igrač bez države i dalje može ući jer
// partija počinje tek kad su sva mjesta popunjena.
function describeSeat(seat, states) {
  const state = SEAT_VIEWS[seat.claim?.state] ? seat.claim.state : 'free';
  return {
    ...SEAT_VIEWS[state],
    state,
    hasStates: Boolean(states?.length),
    statesText: describeStates(states),
    presence: describeSeatPresence({ state, secondsAgo: seat.claim?.secondsAgo }),
    note: states?.length ? '' : 'Ovaj igrač više ne vodi nijednu državu. Možeš ući kao posmatrač; partija čeka da i ovo mjesto bude popunjeno.'
  };
}

function describeLostSeat(lostSeat, autoSeat) {
  if (!lostSeat) return '';
  return autoSeat
    ? 'Partiju je otvorio drugi računar i preuzeo tvoje mjesto. Ako ga preuzmeš nazad, drugi računar ga gubi.'
    : `Mjesto „${lostSeat.name}“ je preuzeo drugi računar. Izaberi slobodno mjesto ili preuzmi svoje nazad.`;
}

// `isStale`: posljednje očitavanje nije uspjelo, pa je prisustvo samo posljednje poznato (REQ-SW-1188).
function describePresenceCount(lobby, isStale = false) {
  return `${isStale ? 'Posljednje poznato: prisutni' : 'Prisutni'} ${lobby.presentCount} od ${lobby.total}`;
}

function describeLobbySeat({ present }, isStale = false) {
  if (isStale) return { label: present ? 'Posljednje poznato: na mreži' : 'Posljednje poznato: čeka se', tone: 'neutral' };
  return present ? { label: 'Na mreži', tone: 'green' } : { label: 'Čeka se', tone: 'neutral' };
}

function describeLobby(lobby, { isStale = false, isLeaving = false } = {}) {
  if (isLeaving) return 'Napuštaš čekaonicu…';
  if (isStale) return lobby ? 'Ulazak u partiju čeka novu uspješnu provjeru prisustva.' : 'Prisustvo još nije poznato.';
  if (!lobby) return 'Provjeravamo ko je prisutan…';
  if (lobby.isComplete) return 'Svi igrači su prisutni. Partija počinje…';
  const missing = (lobby.seats ?? []).filter((seat) => !seat.present).map((seat) => seat.name);
  return missing.length ? `Čekamo: ${missing.join(', ')}.` : 'Svaki igrač mora biti na svom računaru.';
}

// Odredište se gradi od adrese klijenta ili lan adrese domaćina, uz port frontenda.
function buildJoinAddress(location = globalThis.location, lanHost = null, simulationId = null) {
  if (!location?.hostname) return null;
  const isLocal = isLoopbackHost(location.hostname);
  const host = isLocal ? lanHost : location.hostname;
  const id = Number(simulationId);
  const path = Number.isSafeInteger(id) && id > 0 ? `/simulations/${id}` : '/simulations';
  const url = host ? `${location.protocol}//${host}${location.port ? `:${location.port}` : ''}${path}` : null;
  return { isLocal, url };
}

export {
  ENTRY_TITLE_ID,
  buildJoinAddress,
  describeEntryError,
  describeLobby,
  describeLobbySeat,
  describeLostSeat,
  describePresenceCount,
  describeSeat,
  describeStates,
  formatElapsed,
  resolveEntryFocus,
  resolveEntryPhase
};
