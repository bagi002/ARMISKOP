import { useEffect, useRef } from 'react';
import { playSound } from '../utils/gameSound';
import { resolveArrivalSound } from '../utils/gameSoundTriggers';

// Telegraf kad stigne nova stavka spiska, bubanj kad počne novi rat (REQ-SW-1413). groups je null dok spisak nije učitan.
function useArrivalSound(groups) {
  const known = useRef(null);
  const keys = groups ? groups.flatMap((group) => group.items.map((item) => item.key)).join('|') : null;
  useEffect(() => {
    if (!groups) return;
    const sound = resolveArrivalSound(known.current, groups);
    known.current = new Set([...(known.current ?? []), ...groups.flatMap((group) => group.items.map((item) => item.key))]);
    if (sound) playSound(sound);
  }, [keys]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default useArrivalSound;
