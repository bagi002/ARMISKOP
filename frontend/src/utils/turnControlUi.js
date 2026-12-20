// Kontrola poteza u HUD-u (REQ-SW-953): jedno mjesto, a radnja zavisi od moda i spremnosti igraca.
const PROCESSING_LABEL = 'Obrada poteza…';
const SENDING_LABEL = 'Šaljem…';
const LOADING_LABEL = 'Učitavanje poteza…';

// action: 'end' (SP), 'ready' / 'withdraw' (MP), 'reload' kad učitavanje novog poteza nije uspjelo ili 'none' kada igrac
// nema drzavu. Dok se novi potez učitava (isTurnLoading) radnja ne postoji, samo zauzeto dugme (REQ-SW-1213).
// startsTurn: zahtjev ovog igraca upravo pokrece obracun, pa se ekran obrade prikazuje odmah (REQ-SW-666).
function resolveTurnControl({
  autoSeat = false, isReady = false, isBusy = false, isProcessing = false, readyCount = 0, total = 0, hasState = true,
  isTurnLoading = false, isTurnLoadFailed = false
} = {}) {
  const startsTurn = isBusy && !isTurnLoading && !isTurnLoadFailed
    && (autoSeat || (!isReady && total > 0 && readyCount + 1 >= total));
  const processing = isProcessing || startsTurn;
  const base = {
    startsTurn,
    isProcessing: processing,
    isBusy: isBusy || isProcessing,
    busyLabel: processing ? PROCESSING_LABEL : SENDING_LABEL,
    summary: autoSeat || total === 0 ? null : `Spremni ${readyCount} od ${total}`,
    note: null,
    error: ''
  };
  // Igrac bez drzave je u MP-u posmatrac kog potez ne ceka (backend ga vodi kao spremnog, REQ-SW-643).
  if (!hasState && (autoSeat || isReady)) {
    return { ...base, action: 'none', label: '', note: autoSeat ? 'Nemaš državu za potez' : 'Posmatraš partiju' };
  }
  if (isTurnLoadFailed) return { ...base, action: 'reload', label: 'Učitaj novi potez', error: 'Novi potez nije učitan.' };
  if (isTurnLoading && !processing) return { ...base, action: 'none', label: '', isBusy: true, busyLabel: LOADING_LABEL };
  if (autoSeat) return { ...base, action: 'end', label: 'Završi potez' };
  return isReady
    ? { ...base, action: 'withdraw', label: 'Povuci spremnost' }
    : { ...base, action: 'ready', label: 'Spreman za potez' };
}

function buildReadinessRows(players, currentPlayerId) {
  return (players ?? []).map((player) => ({
    id: player.id,
    name: player.name,
    color: player.color ?? null,
    isMe: player.id === currentPlayerId,
    isReady: Boolean(player.ready),
    status: player.ready ? 'Spreman' : 'Još igra'
  }));
}

export { PROCESSING_LABEL, buildReadinessRows, resolveTurnControl };
