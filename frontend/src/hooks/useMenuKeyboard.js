import { useEffect, useState } from 'react';
import { firstEnabledIndex, keepMenuSelection, moveMenuSelection } from '../utils/mainMenuUi';

const EDIT_FIELD_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const NEXT_KEYS = new Set(['ArrowDown', 'ArrowRight', 's', 'S']);
const PREVIOUS_KEYS = new Set(['ArrowUp', 'ArrowLeft', 'w', 'W']);

// Navigacija menija kao u igrama: strelice/WS biraju, Enter potvrdjuje, Esc vraca nazad (REQ-SW-569).
// `isPaused` iskljucuje tastaturu dok je preko menija otvoren prozor, bez gubitka izbora.
// `initialKey` bira stavku pri povratku iz podekrana, npr. "Podrška" u meniju pauze (REQ-SW-1092).
// Klizač u meniju (REQ-SW-1413): strelice lijevo i desno mijenjaju njegovu vrijednost, gore i dolje i dalje biraju stavku.
const isRange = (element) => element?.tagName === 'INPUT' && element.getAttribute('type') === 'range';
const RANGE_KEYS = new Set(['ArrowLeft', 'ArrowRight']);

function useMenuKeyboard(items, { onActivate, onBack, isPaused = false, initialKey = null }) {
  const [selectedIndex, setSelectedIndex] = useState(() => {
    const index = initialKey ? items.findIndex((item) => item.key === initialKey && !item.disabled) : -1;
    return index >= 0 ? index : firstEnabledIndex(items);
  });

  useEffect(() => {
    setSelectedIndex((current) => keepMenuSelection(items, current));
  }, [items]);

  useEffect(() => {
    if (isPaused) return undefined;
    function handleKeyDown(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const onRange = isRange(document.activeElement);
      if (onRange && RANGE_KEYS.has(event.key)) return;
      if (event.key !== 'Escape' && !onRange && EDIT_FIELD_TAGS.has(document.activeElement?.tagName)) return;
      if (NEXT_KEYS.has(event.key)) {
        event.preventDefault();
        setSelectedIndex((current) => moveMenuSelection(items, current, 1));
      } else if (PREVIOUS_KEYS.has(event.key)) {
        event.preventDefault();
        setSelectedIndex((current) => moveMenuSelection(items, current, -1));
      } else if (event.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON' && document.activeElement?.tagName !== 'A') {
        const item = items[selectedIndex];
        if (item && !item.disabled) onActivate(item);
      } else if (event.key === 'Escape' && !event.repeat && onBack) {
        event.preventDefault();
        onBack();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, selectedIndex, onActivate, onBack, isPaused]);

  return [selectedIndex, setSelectedIndex];
}

export default useMenuKeyboard;
