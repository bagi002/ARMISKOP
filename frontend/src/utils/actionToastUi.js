// Poruke o ishodu akcije kao Toast (REQ-SW-592, UI-11): uspjeh zeleno, greska crveno.
// Toast se salje samo kada se poruka pojavi ili promijeni (prazna poruka ne salje nista).
// Uspjeh je kratak da ne zaklanja radni prostor (gradnja / ulaganje).
const SUCCESS_TOAST_MS = 2200;

function resolveActionToasts(previous, next, { successTitle = 'Uradjeno', errorTitle = 'Greska' } = {}) {
  const toasts = [];
  if (next.notice && next.notice !== previous.notice) {
    toasts.push({ tone: 'green', title: successTitle, message: next.notice, duration: SUCCESS_TOAST_MS });
  }
  if (next.error && next.error !== previous.error) {
    toasts.push({ tone: 'red', title: errorTitle, message: next.error });
  }
  return toasts;
}

export { resolveActionToasts };
