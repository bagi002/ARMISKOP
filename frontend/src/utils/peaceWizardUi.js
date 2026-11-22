// Carobnjak mira u stilu nove igre (REQ-SW-590): Esc vraca korak po korak, a modal zatvara tek na prvom koraku.
const PEACE_STEPS = Object.freeze([
  { key: 'basics', label: 'Osnovno' },
  { key: 'parties', label: 'Strane' },
  { key: 'territory', label: 'Teritorija' },
  { key: 'clauses', label: 'Odredbe' },
  { key: 'review', label: 'Pregled' }
]);

// Potvrda potpisa se prvo povlaci, zatim se ide korak nazad; na prvom koraku Esc zatvara carobnjak.
function resolvePeaceEscape({ isConfirming = false, stepIndex = 0 }) {
  if (isConfirming) return 'cancel-confirm';
  if (stepIndex > 0) return 'back';
  return 'close';
}

function formatPeaceStepLabel(stepIndex) {
  return `Korak ${stepIndex + 1} / ${PEACE_STEPS.length}`;
}

export { PEACE_STEPS, formatPeaceStepLabel, resolvePeaceEscape };
