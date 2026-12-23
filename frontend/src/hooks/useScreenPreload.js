import { useEffect, useRef } from 'react';
import { preloadScreen, resolveScreen } from '../utils/screenPreload';

// Prelazak pokazivačem preko cijelog menija ne pokreće učitavanje svake stavke.
const DWELL_MS = 60;
const MENU_LINKS = ':is(.gs-hud, .gs-rail) a[href^="/simulations/"], .sc-nav [data-preload-tab]';

function readTarget(item) {
  const preloadTab = item.getAttribute('data-preload-tab');
  if (preloadTab) return [globalThis.location.pathname, `?tab=${preloadTab}`];
  const url = new URL(item.getAttribute('href'), globalThis.location.origin);
  return [url.pathname, url.search];
}

// Kod i podaci ekrana kreću čim pokazivač ili fokus stane na stavku menija (REQ-SW-1420). Osluškuje dokument, pa važi i za
// meni Komandnog stola i za lijevu traku i za sekcije države, bez rada u svakoj stavci.
function useScreenPreload(access) {
  const latest = useRef(access);
  latest.current = access;
  useEffect(() => {
    let timer = null;
    let current = null;
    const onEnter = (event) => {
      const item = event.target?.closest?.(MENU_LINKS) ?? null;
      if (item === current) return;
      current = item;
      clearTimeout(timer);
      if (!item) return;
      timer = setTimeout(() => {
        const [pathname, search] = readTarget(item);
        preloadScreen(resolveScreen(pathname, search, latest.current));
      }, DWELL_MS);
    };
    document.addEventListener('pointerover', onEnter);
    document.addEventListener('focusin', onEnter);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', onEnter);
      document.removeEventListener('focusin', onEnter);
    };
  }, []);
}

export default useScreenPreload;
