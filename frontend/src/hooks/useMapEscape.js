import { useEffect } from 'react';
import { resolveEscapeAction } from '../utils/mapScreenUi';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';
const FIELD_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

// Esc na mapi (REQ-SW-586) zatvara otvoreni panel prije ljuske: slusa u capture fazi i zaustavlja dogadjaj,
// pa meni pauze dolazi tek kada na mapi nema sta da se zatvori.
function useMapEscape(state, handlers) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape' || FIELD_TAGS.has(event.target?.tagName) || document.querySelector(`${MODAL_DIALOG_SELECTOR}, ${GAME_DRAWER_SELECTOR}`)) return;
      const action = resolveEscapeAction(state);
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      handlers[action]?.();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  });
}

export default useMapEscape;
