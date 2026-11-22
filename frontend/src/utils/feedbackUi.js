// Kontekst i tipovi prijave iz menija pauze (REQ-SW-636).

const FEEDBACK_TYPES = Object.freeze([
  { key: 'bug', label: 'Bug', detail: 'Greska ili neispravno ponasanje' },
  { key: 'improvement', label: 'Unapredjenje', detail: 'Postojece moze bolje' },
  { key: 'suggestion', label: 'Predlog', detail: 'Nova ideja ili zahtjev' }
]);

function capturePauseContext(pathname, search = '', openedAt = new Date().toISOString()) {
  const pagePath = `${pathname || '/'}${search || ''}`;
  const match = String(pathname || '').match(/^\/simulations\/(\d+)(?:\/|$)/);
  return {
    pagePath,
    simulationId: match ? Number(match[1]) : null,
    openedAt
  };
}

export { FEEDBACK_TYPES, capturePauseContext };
