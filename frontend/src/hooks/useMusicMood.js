import { useEffect } from 'react';
import { gameMusic } from '../utils/gameMusic';

// Rat moje države traži ozbiljniju numeru (REQ-SW-1429). groups je null dok spisak „Za ovaj potez“ nije učitan; van partije je mir.
function useMusicMood(groups) {
  const isAtWar = groups ? groups.some((group) => group.items.some((item) => item.source === 'war')) : null;
  useEffect(() => {
    if (isAtWar !== null) gameMusic.setMood(isAtWar ? 'war' : 'peace');
  }, [isAtWar]);
  useEffect(() => () => gameMusic.setMood('peace'), []);
}

export default useMusicMood;
