// Tekst koraka koji zavisi od izbora prečica (REQ-SW-1090, REQ-SW-1091): kartica uvijek opisuje prečice koje stvarno rade.
function describeNavShortcuts(mode) {
  if (mode === 'off') return 'Prečice su isključene; uključuješ ih u Pauza → Podešavanja.';
  if (mode === 'shift') return 'Prečice su Shift+1–9 i Shift+M; mijenjaš ih u Pauza → Podešavanja.';
  return 'Brojevi 1–9 i tipka M su prečice; u Pauza → Podešavanja ih isključuješ ili tražiš Shift.';
}

function describeMapKey(mode) {
  if (mode === 'off') return '';
  return mode === 'shift' ? ' ili Shift+M' : ' ili tipka M';
}

function resolveStepBody(step, context = {}) {
  if (!step) return '';
  return typeof step.body === 'function' ? step.body({ shortcutMode: 'single', ...context }) : step.body;
}

export { describeMapKey, describeNavShortcuts, resolveStepBody };
