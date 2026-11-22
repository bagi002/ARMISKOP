import { useCallback, useEffect, useState } from 'react';
import { createDefaultDecorSettings, createRandomSeed } from '../utils/mapEngine.js';
import { createHistory, pushHistory, redoHistory, undoHistory } from '../utils/mapEditorHistory.js';

// Stanje koraka "Detalji mape" (REQ-SW-344): podesavanja i rucne izmjene sa istorijom (Ctrl+Z / Ctrl+Y).
// Zivi u stranici kreiranja, pa prelazak izmedju koraka ne gubi izmjene.
// `initialSettings`: sacuvani dekor mape koja se ponovo otvara u editoru (REQ-SW-585).
function useDecorEditorState({ isActive, initialSettings = null }) {
  const [history, setHistory] = useState(() => createHistory(initialSettings ?? createDefaultDecorSettings()));
  const commit = useCallback((update) => setHistory((current) => pushHistory(current, update(current.present))), []);
  const undo = useCallback(() => setHistory(undoHistory), []);
  const redo = useCallback(() => setHistory(redoHistory), []);

  useEffect(() => {
    if (!isActive) return undefined;
    const handleKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.target?.tagName === 'INPUT') return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isActive, redo, undo]);

  return {
    settings: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    commit,
    undo,
    redo,
    newLook: () => commit((settings) => ({ ...settings, seed: createRandomSeed() })),
    reset: () => commit(() => createDefaultDecorSettings())
  };
}

export default useDecorEditorState;
