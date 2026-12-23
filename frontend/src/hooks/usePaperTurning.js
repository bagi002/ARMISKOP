import { useCallback, useEffect, useRef, useState } from 'react';
import { isMotionReduced } from '../utils/motionPreference';

// Trajanje mora da prati --paper-turn u newspaper-book.css.
const TURN_MS = 720;

// Listanje (REQ-SW-1379): novi zahtjev odmah završava list koji je u pokretu, a smanjeno kretanje mijenja stranu bez animacije.
function usePaperTurning({ viewCount, resetKey }) {
  const [state, setState] = useState({ viewIndex: 0, turn: null });
  const turnId = useRef(0);

  useEffect(() => setState({ viewIndex: 0, turn: null }), [resetKey]);
  useEffect(() => {
    if (viewCount) setState((current) => (current.viewIndex < viewCount && !current.turn ? current : { viewIndex: Math.min(current.viewIndex, viewCount - 1), turn: null }));
  }, [viewCount]);

  const goTo = useCallback((target) => {
    const to = Math.max(0, Math.min(viewCount - 1, target));
    setState((current) => {
      const from = current.turn ? current.turn.to : current.viewIndex;
      if (from === to || viewCount < 1) return current;
      if (isMotionReduced()) return { viewIndex: to, turn: null };
      turnId.current += 1;
      return { viewIndex: from, turn: { id: turnId.current, from, to } };
    });
  }, [viewCount]);

  const { turn } = state;
  useEffect(() => {
    if (!turn) return undefined;
    const timer = setTimeout(() => setState((current) => (current.turn?.id === turn.id ? { viewIndex: turn.to, turn: null } : current)), TURN_MS);
    return () => clearTimeout(timer);
  }, [turn]);

  return { ...state, goTo };
}

export { TURN_MS };
export default usePaperTurning;
