import { useCallback, useEffect, useState } from 'react';
import { CHRONICLE_OPENED_EVENT, TURN_TRANSITION_MS, resolveTransitionKey } from '../utils/turnTransitionUi';

const CHRONICLE_SELECTOR = '.chronicle-modal';

// Stanje prelaznog ekrana poteza (REQ-SW-577, REQ-SW-1190): sam se zatvara posle TURN_TRANSITION_MS, osim kada ga igrac
// zadrzi tastaturom (Tab, strelice). Enter/Esc/razmak nastavljaju, a zadrzan taster ne radi nista.
// Hronika ga odmah zamjenjuje, da prvi Esc pripadne novinama (REQ-SW-665); vec otvorena hronika ga ne pusta.
function useTurnTransition() {
  const [transition, setTransition] = useState(null);
  const [isHeld, setHeld] = useState(false);
  const dismiss = useCallback(() => setTransition(null), []);
  const show = useCallback((next) => {
    setHeld(false);
    setTransition(next && !document.querySelector(CHRONICLE_SELECTOR) ? next : null);
  }, []);

  useEffect(() => {
    globalThis.addEventListener(CHRONICLE_OPENED_EVENT, dismiss);
    return () => globalThis.removeEventListener(CHRONICLE_OPENED_EVENT, dismiss);
  }, [dismiss]);

  useEffect(() => {
    if (!transition || isHeld) return undefined;
    const timer = setTimeout(dismiss, TURN_TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [dismiss, isHeld, transition]);

  useEffect(() => {
    if (!transition) return undefined;
    // Hvatanje na window: ni dugme poteza ni precice ljuske ne vide taster koji pripada prelaznom ekranu.
    const onKey = (event) => {
      const action = resolveTransitionKey(event);
      if (!action) return;
      event.stopPropagation();
      if (action !== 'scroll') event.preventDefault();
      if (action === 'dismiss') dismiss();
      else if (action !== 'ignore') setHeld(true);
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  }, [dismiss, transition]);

  return { transition, isHeld, show, dismiss };
}

export default useTurnTransition;
