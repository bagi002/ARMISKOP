// Meko osvjezavanje posle poteza u SP/MP (REQ-SW-577, REQ-SW-619): bez punog reload-a stranice.
// Status se pita svakih STATUS_POLL_MS; novi turnNumber pokrece useSeatTurnRefresh
// (vlasnistvo + simulacija + remount sadrzaja). "Osvezi odmah" salje TURN_REFRESH_EVENT.

const STATUS_POLL_MS = 4000;
// Rok za vlasništvo i simulaciju: cijela partija je veća od statusa, pa dobija više vremena (REQ-SW-1213).
const SIMULATION_TIMEOUT_MS = 30000;

// Sastavljeno da ovaj fajl ne sadrzi zabranjene pozive kao gotov string (regresioni skener).
const HARD_RELOAD_PATTERNS = Object.freeze([
  ['location', 'reload'].join('.'),
  ['location', 'assign'].join('.'),
  ['location', 'replace'].join('.'),
  ['window', 'location', 'href'].join('.'),
  ['document', 'location'].join('.'),
  ['navigate', '(0)'].join('')
]);

function describeSoftRefreshPath() {
  return Object.freeze({
    detect: 'MultiplayerContext.turnChanged (status.turnNumber !== seenTurn)',
    refresh: 'useSeatTurnRefresh: reloadOwnership -> fetchSimulationById -> onAdvanced -> acknowledgeTurn',
    remount: 'GameShell contentKey++ (Outlet + MultiplayerBar unutar main)',
    preserve: 'ruta, sjedište (localStorage), inbox (MultiplayerProvider), hronika overlay',
    retry: 'requestTurnRefresh -> TURN_REFRESH_EVENT',
    pollMs: STATUS_POLL_MS
  });
}

function textContainsHardReload(source) {
  return HARD_RELOAD_PATTERNS.some((pattern) => String(source ?? '').includes(pattern));
}

export { HARD_RELOAD_PATTERNS, SIMULATION_TIMEOUT_MS, STATUS_POLL_MS, describeSoftRefreshPath, textContainsHardReload };
