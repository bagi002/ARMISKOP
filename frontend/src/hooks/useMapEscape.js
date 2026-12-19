import { useEffect } from 'react';
import { resolveMapEscape } from '../utils/mapScreenUi';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';

const OPEN_OVERLAY = `${MODAL_DIALOG_SELECTOR}, ${GAME_DRAWER_SELECTOR}`;
const OPEN_HUD_LIST = '.gs-popover-root:has([aria-expanded="true"])';
const PANEL_FIELD = '.map-screen :is(input, textarea, select)';

// Esc na mapi (REQ-SW-586, REQ-SW-955) zatvara samo najgornji sloj prije ljuske: slusa u capture fazi i zaustavlja
// dogadjaj, pa meni pauze dolazi tek kada na mapi nema sta da se zatvori.
function useMapEscape(layers, handlers) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      const step = resolveMapEscape(layers, {
        isOtherLayerOpen: Boolean(document.querySelector(OPEN_OVERLAY) || event.target?.closest?.(OPEN_HUD_LIST)),
        isRepeat: event.repeat,
        isPanelField: Boolean(event.target?.matches?.(PANEL_FIELD))
      });
      if (step === 'pass') return;
      event.preventDefault();
      event.stopPropagation();
      if (step === 'blur') event.target.blur();
      else handlers[step]?.();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  });
}

export default useMapEscape;
