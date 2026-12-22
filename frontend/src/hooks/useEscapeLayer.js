import { useEffect } from 'react';
import { MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';
import { isTypingEvent } from '../utils/keyboardTargetUi';

// Esc zatvara prikaz preko cijelog ekrana prije nego što ljuska otvori meni pauze (REQ-SW-1370); otvoren prozor ima prednost.
function useEscapeLayer(isActive, onClose) {
  useEffect(() => {
    if (!isActive) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || isTypingEvent(event) || document.querySelector(MODAL_DIALOG_SELECTOR)) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  });
}

export default useEscapeLayer;
