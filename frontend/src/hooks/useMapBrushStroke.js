import { useCallback, useEffect, useRef, useState } from 'react';
import { brushLocalsAt, isTypingTarget } from '../utils/peaceMapBrushUi';

const HISTORY_LIMIT = 50;

// Potez cetke na mapi: pritisak zapocinje potez, prevlacenje dodaje celije ispod cetke.
// applyStroke(base, locals, snapshot) racuna novu vrednost od stanja na pocetku poteza
// (snapshot = pomocni podaci sa pocetka, npr. zone), pa brzo prevlacenje ne gubi celije.
// Istorija omogucava "Ponisti" (dugme ili Ctrl+Z van polja za unos).
function useMapBrushStroke({ context, radius, enabled, value, onChange, applyStroke, snapshot = null }) {
  const [hoverLocals, setHoverLocals] = useState([]);
  const [historySize, setHistorySize] = useState(0);
  const historyRef = useRef([]);
  const strokeRef = useRef(null);
  const hoverCenterRef = useRef(null);
  const latest = useRef(null);
  latest.current = { value, onChange, applyStroke, snapshot };

  const pushHistory = useCallback((entry) => {
    historyRef.current = [...historyRef.current.slice(-(HISTORY_LIMIT - 1)), entry];
    setHistorySize(historyRef.current.length);
  }, []);

  const extend = useCallback((point, isStart) => {
    const stroke = strokeRef.current;
    const before = stroke.locals.size;
    brushLocalsAt(context, point, radius).forEach((local) => stroke.locals.add(local));
    if (!isStart && stroke.locals.size === before) return;
    latest.current.onChange(latest.current.applyStroke(stroke.base, [...stroke.locals], stroke.snapshot));
  }, [context, radius]);

  const paint = enabled ? {
    onStrokeStart: (point) => {
      const { value: base, snapshot: strokeSnapshot } = latest.current;
      pushHistory(base);
      strokeRef.current = { base, snapshot: strokeSnapshot, locals: new Set() };
      extend(point, true);
    },
    onStrokeMove: (point) => {
      if (strokeRef.current) extend(point, false);
    },
    onStrokeEnd: () => {
      strokeRef.current = null;
    },
    onHover: (point) => {
      const locals = brushLocalsAt(context, point, radius);
      const center = locals[0] ?? null;
      if (center === hoverCenterRef.current) return;
      hoverCenterRef.current = center;
      setHoverLocals(locals);
    }
  } : null;

  // Pojedinacna izmena van poteza (klik na zonu, dugme) takodje ulazi u istoriju.
  const recordChange = useCallback((nextValue) => {
    pushHistory(latest.current.value);
    latest.current.onChange(nextValue);
  }, [pushHistory]);

  const undo = useCallback(() => {
    const history = historyRef.current;
    if (history.length === 0) return;
    historyRef.current = history.slice(0, -1);
    setHistorySize(historyRef.current.length);
    latest.current.onChange(history[history.length - 1]);
  }, []);

  useEffect(() => {
    const handleKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !isTypingTarget(event.target)) {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [undo]);

  return { paint, hoverLocals: enabled ? hoverLocals : [], canUndo: historySize > 0, undo, recordChange };
}

export default useMapBrushStroke;
