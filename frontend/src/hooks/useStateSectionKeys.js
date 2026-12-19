import { useEffect } from 'react';
import { resolveSectionShortcut } from '../utils/stateSectionsUi';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';

function isEditableTarget(target) {
  const tag = target?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);
}

// Precice sekcija "Moje drzave" (REQ-SW-621): [ / ] prethodna / sljedeca, Alt+1..9 direktno.
// Ne rade dok se kuca u polje ili je otvoren dijalog; cifre bez Alt ostaju ljusci igre (REQ-SW-572).
function useStateSectionKeys(sections, activeKey, onSelect) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (isEditableTarget(event.target) || event.target?.closest?.(GAME_DRAWER_SELECTOR) || document.querySelector(MODAL_DIALOG_SELECTOR)) return;
      const key = resolveSectionShortcut(event, sections, activeKey);
      if (!key || key === activeKey) return;
      event.preventDefault();
      onSelect(key);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sections, activeKey, onSelect]);
}

export default useStateSectionKeys;
