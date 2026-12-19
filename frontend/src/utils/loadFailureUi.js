import { isTransientNotFound } from './fetchRetry.js';
import { describeEntryError } from './partyEntryUi.js';

// Vrsta neuspjelog učitavanja (REQ-SW-1205): `denied` (zapis postoji, ali ga igrač ne smije otvoriti), `missing` (više ga
// nema) ili `failed` (prekid veze ili prolazna greška). Ponovni pokušaj ima smisla samo za `failed`.
function resolveLoadFailureKind(error) {
  if (error?.status === 403) return 'denied';
  if (error?.status === 404 || error?.code === 'state_unified' || isTransientNotFound(error)) return 'missing';
  return 'failed';
}

const DEFAULT_TEXTS = {
  denied: { title: 'Pristup nije dozvoljen' },
  missing: { title: 'Partija nije nađena', message: 'Ova partija više ne postoji.' },
  failed: { title: 'Učitavanje nije uspjelo' }
};

// `texts` mijenja naslov i poruku po vrsti; bez poruke ostaje razlog koji je javio server.
function describeLoadFailure(error, texts = {}) {
  const kind = resolveLoadFailureKind(error);
  const { title, message } = { ...DEFAULT_TEXTS[kind], ...texts[kind] };
  const reason = error?.code === 'state_unified' ? error.message : null;
  return { kind, title, message: reason ?? message ?? describeEntryError(error), canRetry: kind === 'failed' };
}

export { describeLoadFailure, resolveLoadFailureKind };
