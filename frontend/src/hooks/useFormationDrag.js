import { useState } from 'react';
import { resolveSelectionRoots } from '../utils/armyFormationBoardUi';

// Prevlačenje jedinica i formacija, zajedničko za Stablo i Spisak (REQ-SW-1361, REQ-SW-1370): izabrani red nosi cijeli izbor,
// a neizabrani samo sebe. Cilj je { key, error, onDrop }: razlog zabrane gasi puštanje, a roditelj cilja ga ne preuzima.
function useFormationDrag({ index, selection, isSaving }) {
  const [dragIds, setDragIds] = useState(null);
  const [dropKey, setDropKey] = useState(null);
  const end = () => { setDragIds(null); setDropKey(null); };

  const getSourceProps = (row) => ({
    draggable: row.kind !== 'branch' && !isSaving,
    onDragStart: (event) => {
      event.stopPropagation();
      const ids = selection.selectedIds.has(row.id) ? resolveSelectionRoots(index, selection.selectedIds) : [row.id];
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', ids.join(','));
      setDragIds(ids);
    },
    onDragEnd: end
  });
  const canDrop = (resolveError) => Boolean(dragIds) && !isSaving && !resolveError(dragIds);
  const getTargetProps = (key, resolveError, onDrop) => ({
    onDragOver: (event) => {
      if (!dragIds) return;
      event.stopPropagation();
      if (canDrop(resolveError)) {
        event.preventDefault();
        if (dropKey !== key) setDropKey(key);
      } else if (dropKey !== null) setDropKey(null);
    },
    onDrop: (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (canDrop(resolveError)) onDrop(dragIds);
      end();
    }
  });
  // Stanje cilja za boju: '', 'is-open' (može primiti) i 'is-drop' (iznad njega je pokazivač).
  const resolveTargetClass = (key, resolveError) => {
    if (!canDrop(resolveError)) return '';
    return dropKey === key ? 'is-drop' : 'is-open';
  };
  return { dragIds, dropKey, getSourceProps, getTargetProps, resolveTargetClass };
}

export default useFormationDrag;
