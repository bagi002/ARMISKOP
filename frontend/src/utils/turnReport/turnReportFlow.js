// Redoslijed poslije poteza (REQ-SW-1383): prikaz na mapi, Hronika, pa izvještaj. Izvještaj čeka znak da je Hronika
// zatvorena ili da novog izdanja nema.
const CHRONICLE_SETTLED_EVENT = 'armiskop:chronicle-settled';
// Bez znaka od Hronike (zahtjev visi) izvještaj se ipak otvara poslije ovog vremena.
const CHRONICLE_DEADLINE_MS = 8000;

const REPORT_MARKER = 'turn-report.read';
const markerKey = (simulationId, playerId, name) => `armiskop.${name}.${simulationId}.${playerId}`;

function announceChronicleSettled(simulationId) {
  globalThis.dispatchEvent?.(new CustomEvent(CHRONICLE_SETTLED_EVENT, { detail: { simulationId: Number(simulationId) } }));
}

// Potez čiji je izvještaj igrač zatvorio; null znači da ga na ovom računaru još nije vidio.
function readReportMarker(simulationId, playerId, name = REPORT_MARKER) {
  try {
    const raw = globalThis.localStorage?.getItem(markerKey(simulationId, playerId, name));
    return raw === null || raw === undefined || !Number.isInteger(Number(raw)) ? null : Number(raw);
  } catch {
    return null;
  }
}

function writeReportMarker(simulationId, playerId, turnNumber, name = REPORT_MARKER) {
  try {
    globalThis.localStorage?.setItem(markerKey(simulationId, playerId, name), String(turnNumber));
  } catch {
    // Bez skladišta izvještaj se poslije osvježavanja može otvoriti ponovo; nije greška.
  }
}

// Prva posjeta samo pamti zatečeni izvještaj, osim kad je potez upravo odigran pred igračem.
function shouldOpenReport({ turnNumber, marker, isFreshTurn }) {
  if (!Number.isInteger(turnNumber)) return false;
  return marker === null ? isFreshTurn : turnNumber > marker;
}

export {
  CHRONICLE_DEADLINE_MS, CHRONICLE_SETTLED_EVENT, announceChronicleSettled, readReportMarker, shouldOpenReport, writeReportMarker
};
