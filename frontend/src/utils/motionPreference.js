// Smanjeno kretanje (REQ-SW-1192): važi samo sistemski izbor (prefers-reduced-motion); pravilo je u ui-tokens.css.
// Izbor „Kretanje“ je uklonjen iz Podešavanja (REQ-SW-959), pa se stari zapis armiskop.motion više ne čita.
function isMotionReduced() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export { isMotionReduced };
