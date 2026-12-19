import { useEffect } from 'react';
import { resolveSectionShortcut } from '../utils/stateSectionsUi';
import { isTypingEvent } from '../utils/keyboardTargetUi';
import { resolveCharacterShortcut } from '../utils/shortcutPreference';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';
import useShortcutMode from './useShortcutMode';

// Precice sekcija "Moje drzave" (REQ-SW-621): [ / ] prethodna / sljedeca, Alt+1..9 direktno.
// Ne rade dok se kuca u polje ili je otvoren dijalog; cifre bez Alt ostaju ljusci igre (REQ-SW-572).
// [ i ] su jednokarakterne prečice i prate izbor iz Podešavanja; Alt+broj radi uvijek (REQ-SW-1091).
function useStateSectionKeys(sections, activeKey, onSelect) {
  const shortcutMode = useShortcutMode();

  useEffect(() => {
    function handleKeyDown(event) {
      if (isTypingEvent(event) || event.target?.closest?.(GAME_DRAWER_SELECTOR) || document.querySelector(MODAL_DIALOG_SELECTOR)) return;
      let shortcut = event;
      if (!event.altKey) {
        const character = resolveCharacterShortcut(event, shortcutMode);
        if (character !== '[' && character !== ']') return;
        shortcut = { key: character, ctrlKey: event.ctrlKey, metaKey: event.metaKey };
      }
      const key = resolveSectionShortcut(shortcut, sections, activeKey);
      if (!key || key === activeKey) return;
      event.preventDefault();
      onSelect(key);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sections, activeKey, onSelect, shortcutMode]);
}

export default useStateSectionKeys;
