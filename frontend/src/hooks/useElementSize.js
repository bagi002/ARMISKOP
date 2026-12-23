import { useLayoutEffect, useState } from 'react';

const SETTLE_MS = 120;
const readSize = (element) => ({ width: element?.clientWidth ?? 0, height: element?.clientHeight ?? 0 });

// Unutrašnja mjera elementa; promjena veličine se javlja kad prozor stane, da se list ne prelama pri svakom pomaku.
function useElementSize(ref) {
  const [size, setSize] = useState(null);
  useLayoutEffect(() => {
    const element = ref.current;
    setSize(readSize(element));
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    let timer = null;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => setSize((current) => {
        const next = readSize(element);
        return current && current.width === next.width && current.height === next.height ? current : next;
      }), SETTLE_MS);
    });
    observer.observe(element);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref]);
  return size;
}

export default useElementSize;
