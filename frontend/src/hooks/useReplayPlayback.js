import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isMotionReduced } from '../utils/motionPreference';
import { resolveReplayKey } from '../utils/turnReplayUi';

// Tok jednog prikaza poteza (REQ-SW-1378): kad se završi sam, zatvara se. Klik ili pomjeranje mape odmah daje konačno
// stanje, a prikaz ostaje otvoren dok igrač ne nastavi. Uz smanjeno kretanje odmah se vidi konačno stanje.
function useReplayPlayback({ scenes, isManual, onClose }) {
  const canPlay = Boolean(scenes) && !isMotionReduced();
  const [isPlaying, setPlaying] = useState(canPlay);
  const [isHeld, setHeld] = useState(isManual || !canPlay);
  const [round, setRound] = useState(0);
  const latest = useRef(null);
  latest.current = { isHeld, onClose };

  const hold = useCallback(() => setHeld(true), []);
  const finish = useCallback(() => {
    setHeld(true);
    setPlaying(false);
  }, []);
  const repeat = useCallback(() => {
    setHeld(true);
    setPlaying(true);
    setRound((value) => value + 1);
  }, []);

  const transition = useMemo(() => (isPlaying && scenes ? {
    round,
    fromScene: scenes.fromScene,
    areas: scenes.areas,
    onEnd: (reason) => {
      if (reason === 'interrupted') return finish();
      setPlaying(false);
      return latest.current.isHeld ? undefined : latest.current.onClose();
    }
  } : null), [finish, isPlaying, round, scenes]);

  useEffect(() => {
    // Hvatanje na window: ni mapa ni prečice ljuske ne vide taster koji pripada prikazu poteza.
    const onKey = (event) => {
      const action = resolveReplayKey(event, Boolean(event.target?.closest?.('[data-turn-dialog] button')));
      if (!action) return;
      event.stopImmediatePropagation();
      if (action === 'hold') hold();
      if (action === 'close' || action === 'ignore') event.preventDefault();
      if (action === 'close') latest.current.onClose();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  }, [hold]);

  return { transition, canPlay, isHeld, isPlaying, finish, repeat };
}

export default useReplayPlayback;
