import { useEffect, useRef } from 'react';
import { GAME_DRAWER_SELECTOR } from '../utils/drawerFocusUi';
import { CONTENT_ID } from '../utils/turnFocusUi';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Fokus u modalu (REQ-SW-571): pri otvaranju ide na prvi element (ili [data-autofocus]), Tab kruzi unutar
// modala, Esc zatvara, a pri zatvaranju se fokus vraca elementu koji je modal otvorio.
function useModalFocus(isOpen, onClose) {
  const containerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    const previous = document.activeElement;
    const previousDrawer = previous?.closest(GAME_DRAWER_SELECTOR);
    const container = containerRef.current;
    const focusables = () => Array.from(container?.querySelectorAll(FOCUSABLE) ?? []);
    (container?.querySelector('[data-autofocus]') ?? focusables()[0] ?? container)?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        // Zadržan Esc ne smije zatvoriti i sljedeći prozor: poslije Hronike odmah dolazi izvještaj poteza (REQ-SW-1383).
        if (!event.repeat) onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    container?.addEventListener('keydown', handleKeyDown);
    return () => {
      container?.removeEventListener('keydown', handleKeyDown);
      if (previous?.isConnected) previous.focus();
      else if (previousDrawer?.isConnected) previousDrawer.focus();
      // Otvarač je nestao sa zamjenom sadržaja poslije poteza (REQ-SW-1190).
      else if (document.activeElement === document.body) document.getElementById(CONTENT_ID)?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return containerRef;
}

export default useModalFocus;
