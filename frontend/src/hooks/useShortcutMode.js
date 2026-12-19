import { useSyncExternalStore } from 'react';
import { getShortcutMode, subscribeShortcutMode } from '../utils/shortcutPreference';

// Trenutni izbor jednokarakternih prečica (REQ-SW-1091); meni, tutorijal i tastatura se osvježe čim se izbor promijeni.
function useShortcutMode() {
  return useSyncExternalStore(subscribeShortcutMode, getShortcutMode, getShortcutMode);
}

export default useShortcutMode;
