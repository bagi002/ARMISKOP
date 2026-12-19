import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveShortcutItem, shouldHandleShellKey } from '../utils/gameShellUi';
import { buildNavGroups, resolveNavHref } from '../utils/simulationNavigation';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';

function isEditableTarget(target) {
  const tag = target?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);
}

function resolveShortcutNavItem(key, navProfile) {
  const base = resolveShortcutItem(key);
  if (!base) return null;
  const profileItem = buildNavGroups(navProfile)
    .flatMap((group) => group.items)
    .find((item) => item.key === base.key);
  return profileItem ?? base;
}

// Precice ljuske (REQ-SW-572): 1-9 i M vode na ekrane, Esc otvara meni pauze; dok je pauza otvorena
// tastaturom upravlja meni pauze. U play profilu 3/4 vode na Moju drzavu / Moje vojske (REQ-SW-599).
function useShellKeyboard(simulationId, { isPaused, onPause, ownedStates = [], navProfile = 'full' }) {
  const navigate = useNavigate();

  useEffect(() => {
    if (isPaused) return undefined;
    function handleKeyDown(event) {
      if (event.defaultPrevented || event.target?.closest?.(GAME_DRAWER_SELECTOR)) return;
      const allowed = shouldHandleShellKey({
        isEditable: isEditableTarget(event.target),
        hasOpenDialog: Boolean(document.querySelector(MODAL_DIALOG_SELECTOR)),
        hasModifier: event.ctrlKey || event.altKey || event.metaKey
      });
      if (!allowed) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onPause();
        return;
      }
      const item = resolveShortcutNavItem(event.key, navProfile);
      if (!item) return;
      event.preventDefault();
      navigate(resolveNavHref(simulationId, item, { ownedStates }));
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPaused, navigate, navProfile, onPause, ownedStates, simulationId]);
}

export default useShellKeyboard;
