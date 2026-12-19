import { useLayoutEffect, useSyncExternalStore } from 'react';
import { isDeskShell, publishDeskShell, subscribeShellStyle } from '../utils/shellStyle';

// true dok je otvoren ekran u Komandnom stolu; čita ga ljuska partije.
function useDeskShell() {
  return useSyncExternalStore(subscribeShellStyle, isDeskShell, () => false);
}

// Ekran objavljuje stil prije iscrtavanja, pa se stari okvir ne vidi ni na trenutak.
function usePublishDeskShell(active) {
  useLayoutEffect(() => (active ? publishDeskShell() : undefined), [active]);
}

export { useDeskShell, usePublishDeskShell };
