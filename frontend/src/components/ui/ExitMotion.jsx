import { useEffect, useLayoutEffect, useRef } from 'react';
import { playExit } from '../../utils/exitMotion';

// Stavlja se u prozor koji nestaje (REQ-SW-1415). `target` je ref korijena prozora. React sam odveže ref prije odjave
// djeteta, pa se element pamti čim se prozor prikaže.
function ExitMotion({ target, kind = 'window' }) {
  const element = useRef(null);
  useEffect(() => { element.current = target.current; }, [target]);
  useLayoutEffect(() => () => playExit(element.current, kind), [kind]);
  return null;
}

export default ExitMotion;
