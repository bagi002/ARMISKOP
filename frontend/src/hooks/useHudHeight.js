import { useLayoutEffect, useRef } from 'react';

const HUD_HEIGHT = '--gs-hud-height';

// Jedini izvor visine gornje trake (REQ-SW-1348): mjeri se stvarno zaglavlje, pa sadržaj, Depeše, bočni paneli i mapa
// počinju tačno ispod njega. Prije mjerenja i bez ResizeObserver-a važi početna vrijednost iz game-shell.css i ks-shell.css.
function useHudHeight() {
  const headerRef = useRef(null);
  useLayoutEffect(() => {
    const header = headerRef.current;
    const root = globalThis.document?.documentElement;
    if (!header || !root || typeof globalThis.ResizeObserver !== 'function') return undefined;
    let shown = null;
    const measure = () => {
      const height = header.offsetHeight;
      if (!height || height === shown) return;
      shown = height;
      root.style.setProperty(HUD_HEIGHT, `${height}px`);
    };
    measure();
    const observer = new globalThis.ResizeObserver(measure);
    observer.observe(header, { box: 'border-box' });
    return () => {
      observer.disconnect();
      if (shown) root.style.removeProperty(HUD_HEIGHT);
    };
  }, []);
  return headerRef;
}

export default useHudHeight;
