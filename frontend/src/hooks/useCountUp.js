import { useLayoutEffect, useRef, useState } from 'react';
import { canAnimate, countValue, isCovered } from '../utils/dataMotion';

// Odbrojavanje do nove vrijednosti (REQ-SW-1414). Vraća broj za prikaz ili null kad prikaz već stoji na tačnoj vrijednosti.
// `subject` je ono čiji je broj (npr. država): promjena subjekta ne odbrojava. Nova promjena nastavlja od prikazanog broja.
function useCountUp(value, subject) {
  const [frameValue, setFrameValue] = useState(null);
  const last = useRef({ value, subject, shown: value });

  useLayoutEffect(() => {
    const previous = last.current;
    const from = previous.shown;
    const isSame = previous.subject !== subject || !Number.isFinite(from) || !Number.isFinite(value) || Math.round(from) === Math.round(value);
    last.current = { value, subject, shown: isSame ? value : from };
    if (isSame || !canAnimate()) {
      last.current.shown = value;
      setFrameValue(null);
      return undefined;
    }
    let startedAt = null;
    let frame = null;
    const step = (now) => {
      if (isCovered()) startedAt = null;
      else {
        startedAt ??= now;
        const next = countValue(from, value, now - startedAt);
        last.current.shown = next;
        if (next === value) {
          setFrameValue(null);
          return;
        }
        setFrameValue(next);
      }
      frame = globalThis.requestAnimationFrame(step);
    };
    setFrameValue(from);
    frame = globalThis.requestAnimationFrame(step);
    return () => globalThis.cancelAnimationFrame(frame);
  }, [value, subject]);

  return last.current.subject === subject ? frameValue : null;
}

export default useCountUp;
