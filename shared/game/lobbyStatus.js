// Cekaonica partije sa vise igraca (REQ-SW-617): partija krece tek kada svako sjediste drzi poseban,
// aktivan racunar (pregledac). Isto vazi za novu igru i za "Nastavi" (ucitanu partiju).

// seats: [{ id, name, color, present, isMe, clientKey }] - clientKey je oznaka racunara (samo na serveru).
function summarizeLobby(seats) {
  const list = seats ?? [];
  const present = list.filter((seat) => seat.present);
  const distinctClients = new Set(present.map((seat) => seat.clientKey).filter(Boolean)).size;
  const total = list.length;
  return {
    total,
    presentCount: present.length,
    isComplete: total > 0 && present.length === total && distinctClients === total,
    seats: list.map(({ clientKey: _clientKey, ...seat }) => seat)
  };
}

// Cekaonica postoji samo kada partija ima vise od jednog sjedista (SP ulazi odmah).
function needsLobby({ usesSeats, players }) {
  return Boolean(usesSeats) && (players?.length ?? 0) > 1;
}

function describeLobby(lobby) {
  if (!lobby) return 'Provjera igraca...';
  if (lobby.isComplete) return 'Svi igraci su tu - partija pocinje.';
  const missing = lobby.total - lobby.presentCount;
  return `Ceka se jos ${missing} ${missing === 1 ? 'igrac' : 'igraca'} (${lobby.presentCount} od ${lobby.total}).`;
}

export { describeLobby, needsLobby, summarizeLobby };
