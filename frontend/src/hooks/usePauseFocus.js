import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Fokus menija pauze (REQ-SW-1092): Tab ostaje u meniju i njegovim podekranima, a poslije zatvaranja fokus se vraća
// elementu koji je pauzu otvorio (dugme Pauza, stavka trake ili stranica), odnosno sadržaju partije ako ga više nema.
function usePauseFocus() {
  const panelRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    function onKeyDown(event) {
      const panel = panelRef.current;
      if (event.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = panel.contains(document.activeElement);
      if (!inside || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const target = opener?.isConnected && opener !== document.body ? opener : document.getElementById('gs-content');
      target?.focus?.({ preventScroll: true });
    };
  }, []);

  return panelRef;
}

export default usePauseFocus;
