import { useEffect } from 'react';
import { resolveEditorEscape } from '../utils/mapEditorUi';

const FIELD_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

// Tastatura editora mapa (REQ-SW-1061): Ctrl+S čuva, Esc u polju samo skida fokus, sljedeći Esc traži izlaz.
// Zatvaranje kartice sa nesačuvanim izmjenama pita pregledač za potvrdu.
function useMapEditorKeys({ save, requestExit, isDirty }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented) return;
      const isDialogOpen = Boolean(document.querySelector('[role="dialog"]'));
      if (!isDialogOpen && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        save();
        return;
      }
      if (event.key !== 'Escape') return;
      const target = event.target;
      const isField = FIELD_TAGS.has(target?.tagName) || Boolean(target?.isContentEditable);
      const step = resolveEditorEscape({ isDialogOpen, isField, isRepeat: event.repeat });
      if (step === 'pass') return;
      event.preventDefault();
      if (step === 'blur') target.blur();
      else if (step === 'exit') requestExit();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [requestExit, save]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    globalThis.addEventListener('beforeunload', onBeforeUnload);
    return () => globalThis.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);
}

export default useMapEditorKeys;
