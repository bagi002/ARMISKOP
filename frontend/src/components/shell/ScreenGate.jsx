import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useScreenPreload from '../../hooks/useScreenPreload';
import { createScreenHold } from '../../utils/screenHold';
import { isPageReady, isScreenReady, preloadScreen, resolveScreen } from '../../utils/screenPreload';
import RouteLoadingFallback from './RouteLoadingFallback';

const hold = createScreenHold({ isReady: isScreenReady, preload: preloadScreen });

// Prelazak na drugi ekran ili karticu države (REQ-SW-1420, #1007): prethodni ekran ostaje dok novi nema kod i podatke,
// najviše 400 ms. Ruter mijenja adresu kroz startTransition, pa bačeno obećanje ne sklanja ono što je već nacrtano.
// Prvi prikaz (ulaz u partiju, novi potez) i promjena filtera na istom ekranu ne čekaju.
function ScreenGate({ children }) {
  const { pathname, search } = useLocation();
  const access = useMultiplayer();
  useScreenPreload(access);
  const [, reveal] = useState(0);
  const shownKey = useRef(null);
  const tab = new URLSearchParams(search).get('tab') ?? '';
  const key = `${pathname}?${pathname.includes('/states/') ? tab : ''}`;
  const isOpening = shownKey.current !== null && shownKey.current !== key;
  const screen = isOpening ? resolveScreen(pathname, search, access) : null;
  const waiting = isOpening ? hold.begin(key, screen) : null;
  if (waiting) throw waiting;
  // Kod još stiže poslije isteka čekanja: poruka stoji u okviru ekrana, ne preko cijele igre.
  const needsCode = isOpening && !isPageReady(screen);

  useEffect(() => {
    shownKey.current = key;
    hold.finish();
    if (needsCode) reveal((count) => count + 1);
  }, [key, needsCode]);

  return needsCode ? <RouteLoadingFallback /> : children;
}

export default ScreenGate;
