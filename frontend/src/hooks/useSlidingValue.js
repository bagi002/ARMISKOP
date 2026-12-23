import { useEffect, useRef, useState } from 'react';
import { canAnimate, isCovered, recallShown, rememberShown } from '../utils/dataMotion';

const COVER_CHECK_MS = 200;

// Vrijednost trake koja poslije poteza kreće od ranije prikazane (REQ-SW-1414); samo klizanje radi CSS.
function useSlidingValue(value, memoryKey) {
  const [initial, setInitial] = useState(() => (canAnimate() ? recallShown(memoryKey) : undefined));
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    if (initial === undefined) return undefined;
    // Dva kadra: pregledač mora prvo nacrtati staru širinu da bi imao odakle da klizi. Ispod ekrana poteza traka čeka.
    let frame = null;
    let timer = null;
    const start = () => {
      if (isCovered()) timer = setTimeout(start, COVER_CHECK_MS);
      else frame = globalThis.requestAnimationFrame(() => { frame = globalThis.requestAnimationFrame(() => setInitial(undefined)); });
    };
    start();
    return () => {
      clearTimeout(timer);
      if (frame !== null) globalThis.cancelAnimationFrame(frame);
    };
  }, [initial]);
  useEffect(() => rememberShown(memoryKey, value, { isLive: true }), [memoryKey, value]);
  useEffect(() => () => rememberShown(memoryKey, latest.current), [memoryKey]);
  return initial ?? value;
}

export default useSlidingValue;
