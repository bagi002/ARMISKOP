import { useEffect, useRef } from 'react';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';

// Odnosi prate potez (GM dogadjaj ili status partije) i odgovor na depesu (REQ-SW-664).
function useRelationsRefresh(simulationId, turnNumber, reload) {
  const lastTurn = useRef(turnNumber);

  useEffect(() => {
    const previous = lastTurn.current;
    lastTurn.current = turnNumber;
    if (previous != null && previous !== turnNumber) reload();
  }, [turnNumber, reload]);

  useEffect(() => {
    const onChanged = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) reload();
    };
    const events = [TURN_ADVANCED_EVENT, OPEN_ITEMS_CHANGED_EVENT];
    events.forEach((name) => globalThis.addEventListener(name, onChanged));
    return () => events.forEach((name) => globalThis.removeEventListener(name, onChanged));
  }, [simulationId, reload]);
}

export default useRelationsRefresh;
