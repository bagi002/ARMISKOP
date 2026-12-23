import { useEffect, useLayoutEffect, useRef } from 'react';
import { bump, enterPanel, slideLine } from '../utils/motion';

// Linija izabrane kartice klizi do nove (REQ-SW-1415). getActive vraća element izabrane kartice; prvi prikaz stoji.
function useSlidingLine(activeKey, getActive) {
  const previous = useRef(null);
  useLayoutEffect(() => {
    const active = getActive() ?? null;
    if (active && previous.current) slideLine(previous.current, active);
    previous.current = active;
  }, [activeKey]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Sadržaj nove kartice ulazi iz smjera u kojem je kartica.
function usePanelEntrance(index, getPanel) {
  const previous = useRef(index);
  useLayoutEffect(() => {
    if (previous.current >= 0 && index >= 0 && previous.current !== index) enterPanel(getPanel(), index > previous.current ? 1 : -1);
    previous.current = index;
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Brojač poskoči samo kad poraste; čitanje poruka ga smanjuje bez pokreta.
function useBumpOnIncrease(count) {
  const ref = useRef(null);
  const previous = useRef(count);
  useEffect(() => {
    if (count > previous.current) bump(ref.current);
    previous.current = count;
  }, [count]);
  return ref;
}

export { useBumpOnIncrease, usePanelEntrance, useSlidingLine };
