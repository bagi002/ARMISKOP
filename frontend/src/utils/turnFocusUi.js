// Fokus ekrana poteza: obrada i prelazni ekran (REQ-SW-1190).
const TURN_DIALOG_SELECTOR = '[data-turn-dialog]';
const CONTENT_ID = 'gs-content';
const REPEAT_ACTIVATION_KEYS = new Set(['Enter', ' ']);

function focusElement(page, element) {
  if (!element?.isConnected || element === page.body) return false;
  element.focus({ preventScroll: true });
  return page.activeElement === element;
}

// Fokus ide na [data-autofocus] ili sam ekran i ostaje u njemu. Ako ga za to vrijeme uzme nešto ispod (dosije odluke koji
// se sam otvorio), to postaje odredište povratka. Vraćena funkcija vraća fokus otvaraču, a kada ga zamjena sadržaja ukloni
// ili je isključen, sadržaju partije. Fokus koji je već u drugom prozoru se ne dira.
function bindTurnFocus(page, dialog) {
  let returnTo = page.activeElement;
  const takeFocus = () => focusElement(page, dialog.querySelector('[data-autofocus]') ?? dialog);
  const onFocusIn = (event) => {
    if (dialog.contains(event.target) || event.target.closest?.(TURN_DIALOG_SELECTOR)) return;
    returnTo = event.target;
    takeFocus();
  };
  takeFocus();
  page.addEventListener('focusin', onFocusIn);

  return () => {
    page.removeEventListener('focusin', onFocusIn);
    const active = page.activeElement;
    if (active && active !== page.body && !dialog.contains(active)) return;
    const other = [...page.querySelectorAll(TURN_DIALOG_SELECTOR)].find((item) => item !== dialog);
    if (other && focusElement(page, other.querySelector('[data-autofocus]') ?? other)) return;
    if (!focusElement(page, returnTo)) focusElement(page, page.getElementById(CONTENT_ID));
  };
}

// Dugme poteza dobija fokus nazad dok je Enter možda još pritisnut: ponovljeni taster ne smije pokrenuti novi potez.
function blockRepeatedTurnKey(event) {
  if (event.repeat && REPEAT_ACTIVATION_KEYS.has(event.key) && event.target.closest?.('.gs-turn-button')) event.preventDefault();
}

export { CONTENT_ID, TURN_DIALOG_SELECTOR, bindTurnFocus, blockRepeatedTurnKey };
