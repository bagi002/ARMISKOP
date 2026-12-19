import { useCallback, useMemo, useRef, useState } from 'react';
import { buildMapEntityOptions, filterMapEntities } from '../utils/mapEntityList.js';

// Stanje tastaturne pretrage entiteta mape (REQ-SW-586). Izbor ide kroz istu funkciju kao klik misem (onPick);
// openerRef je dugme na traci alata na koje se vraca fokus kada se pretraga ili panel zatvore.
function useMapEntityFinder({ scene, showCities, states, onPick }) {
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const openerRef = useRef(null);
  const returnFocusRef = useRef(false);
  const options = useMemo(() => buildMapEntityOptions({ scene, showCities, states }), [scene, showCities, states]);
  const result = useMemo(() => filterMapEntities(options, query), [options, query]);

  const restoreFocus = useCallback(() => {
    if (!returnFocusRef.current) return;
    returnFocusRef.current = false;
    openerRef.current?.focus();
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    restoreFocus();
  }, [restoreFocus]);
  const toggle = useCallback(() => {
    if (isOpen) return close();
    returnFocusRef.current = true;
    return setOpen(true);
  }, [isOpen, close]);
  const forgetOpener = useCallback(() => { returnFocusRef.current = false; }, []);
  const pick = useCallback((option) => {
    setOpen(false);
    setQuery('');
    onPick(option.target, {});
  }, [onPick]);

  return { isOpen, query, setQuery, result, openerRef, toggle, close, pick, restoreFocus, forgetOpener };
}

export default useMapEntityFinder;
