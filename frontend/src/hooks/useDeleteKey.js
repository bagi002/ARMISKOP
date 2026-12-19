import { useEffect } from 'react';
import { isDeleteKey } from '../utils/loadGameUi';

// Tipka Delete traži potvrdu brisanja izabrane stavke (REQ-SW-584, REQ-SW-960); dok je potvrda otvorena ne radi.
function useDeleteKey(target, { hasOpenDialog, onRequest }) {
  useEffect(() => {
    const onKey = (event) => {
      if (!target || !isDeleteKey({ key: event.key, targetTag: event.target?.tagName, hasOpenDialog })) return;
      event.preventDefault();
      onRequest(target);
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [target, hasOpenDialog, onRequest]);
}

export default useDeleteKey;
