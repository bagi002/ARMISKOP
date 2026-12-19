import { useEffect, useState } from 'react';
import { firstEnabledIndex, moveMenuSelection } from '../utils/mainMenuUi';

const NEXT_KEYS = new Set(['ArrowDown', 'ArrowRight', 's', 'S']);
const PREVIOUS_KEYS = new Set(['ArrowUp', 'ArrowLeft', 'w', 'W']);

// Navigacija menija kao u igrama: strelice/WS biraju, Enter potvrdjuje, Esc vraca nazad (REQ-SW-569).
// `isPaused` iskljucuje tastaturu dok je preko menija otvoren prozor, bez gubitka izbora.
function useMenuKeyboard(items, { onActivate, onBack, isPaused = false }) {
  const [selectedIndex, setSelectedIndex] = useState(() => firstEnabledIndex(items));

  useEffect(() => {
    setSelectedIndex((current) => (items[current] && !items[current].disabled ? current : firstEnabledIndex(items)));
  }, [items]);

  useEffect(() => {
    if (isPaused) return undefined;
    function handleKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (NEXT_KEYS.has(event.key)) {
        event.preventDefault();
        setSelectedIndex((current) => moveMenuSelection(items, current, 1));
      } else if (PREVIOUS_KEYS.has(event.key)) {
        event.preventDefault();
        setSelectedIndex((current) => moveMenuSelection(items, current, -1));
      } else if (event.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON' && document.activeElement?.tagName !== 'A') {
        const item = items[selectedIndex];
        if (item && !item.disabled) onActivate(item);
      } else if (event.key === 'Escape' && onBack) {
        onBack();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, selectedIndex, onActivate, onBack, isPaused]);

  return [selectedIndex, setSelectedIndex];
}

export default useMenuKeyboard;
