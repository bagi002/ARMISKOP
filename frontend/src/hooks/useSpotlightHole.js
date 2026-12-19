import { useLayoutEffect, useState } from 'react';
import { measureRect, sameRect } from '../tutorial/spotlightLayout';

// Otvor spotlight-a prati cilj i kad se pomjeri bez skrolovanja (REQ-SW-1090): promjena veličine cilja ili stranice,
// otvaranje lijeve navigacije i kraj CSS prelaza ponovo mjere cilj.
function useSpotlightHole(targetEl, targetReady) {
  const [hole, setHole] = useState(null);

  useLayoutEffect(() => {
    if (!targetReady || !targetEl) {
      setHole(null);
      return undefined;
    }
    const update = () => setHole((current) => {
      const next = measureRect(targetEl);
      return sameRect(current, next) ? current : next;
    });
    update();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(targetEl);
    observer?.observe(document.body);
    globalThis.addEventListener('resize', update);
    globalThis.addEventListener('scroll', update, true);
    globalThis.addEventListener('transitionend', update, true);
    return () => {
      observer?.disconnect();
      globalThis.removeEventListener('resize', update);
      globalThis.removeEventListener('scroll', update, true);
      globalThis.removeEventListener('transitionend', update, true);
    };
  }, [targetEl, targetReady]);

  return hole;
}

export default useSpotlightHole;
