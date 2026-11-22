import { useCallback, useEffect, useState } from 'react';
import { CHRONICLE_OPENED_EVENT, TURN_TRANSITION_MS, isTransitionSkipKey } from '../utils/turnTransitionUi';

// Stanje prelaznog ekrana poteza (REQ-SW-577): sam se zatvara posle TURN_TRANSITION_MS, Enter/Esc/razmak preskacu.
// Hronika ga odmah zamjenjuje, da prvi Esc pripadne novinama (REQ-SW-665).
function useTurnTransition() {
  const [transition, setTransition] = useState(null);
  const dismiss = useCallback(() => setTransition(null), []);
  const show = useCallback((next) => setTransition(next ?? null), []);

  useEffect(() => {
    globalThis.addEventListener(CHRONICLE_OPENED_EVENT, dismiss);
    return () => globalThis.removeEventListener(CHRONICLE_OPENED_EVENT, dismiss);
  }, [dismiss]);

  useEffect(() => {
    if (!transition) return undefined;
    const timer = setTimeout(dismiss, TURN_TRANSITION_MS);
    const onKey = (event) => {
      if (!isTransitionSkipKey(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(timer);
      globalThis.removeEventListener('keydown', onKey, true);
    };
  }, [dismiss, transition]);

  return { transition, show, dismiss };
}

export default useTurnTransition;
