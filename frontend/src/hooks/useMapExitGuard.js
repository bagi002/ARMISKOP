import { useCallback, useEffect, useRef, useState } from 'react';
import { armHistoryExitGuard } from '../utils/historyExitGuard';

// Jedna potvrda za svaki izlaz iz editora mapa (REQ-SW-1201): "Izađi", Esc i putanja idu kroz `requestExit`, a Nazad
// i Naprijed pregledača kroz zaštitu historije. Potvrda nastavlja baš onaj izlaz koji je igrač tražio.
function useMapExitGuard({ isDirty, onLeave }) {
  // null: potvrda nije otvorena; { delta: null }: izlaz u katalog; { delta: n }: korak kroz historiju.
  const [pending, setPending] = useState(null);
  const guardRef = useRef(null);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  useEffect(() => {
    const guard = armHistoryExitGuard({ isBlocked: () => isDirtyRef.current, onBlocked: (delta) => setPending({ delta }) });
    guardRef.current = guard;
    return guard.dispose;
  }, []);

  // Čuvanje koje završi dok je potvrda otvorena uklanja razlog za pitanje.
  useEffect(() => {
    if (!isDirty) setPending(null);
  }, [isDirty]);

  const requestExit = useCallback(() => (isDirty ? setPending({ delta: null }) : onLeave()), [isDirty, onLeave]);
  const cancelExit = useCallback(() => setPending(null), []);
  const confirmExit = () => {
    setPending(null);
    if (pending?.delta) guardRef.current.leave(pending.delta);
    else onLeave();
  };

  return { isExitOpen: pending !== null, requestExit, confirmExit, cancelExit };
}

export default useMapExitGuard;
