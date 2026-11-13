import { useCallback, useMemo, useRef, useState } from 'react';
import { resolveStackDropTargetIds } from '../utils/armyQuickTransferUi';

const ARMY_STACK_DRAG_DATA_TYPE = 'application/x-armiskop-army-stack';

// Prevlacenje reda tabele naoruzanja na grupu ili jedinicu u stablu; pustanje javlja red i cilj,
// a premjestanje se potvrdjuje u postojecem modalu (REQ-SW-484).
function useArmyStackDrag({ groups, disabled = false, onDropStack }) {
  const draggedStackRef = useRef(null);
  const [draggedStack, setDraggedStack] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);
  const targetIds = useMemo(() => resolveStackDropTargetIds(groups, draggedStack), [groups, draggedStack]);

  const clearDragState = useCallback(() => {
    draggedStackRef.current = null;
    setDraggedStack(null);
    setDropTargetId(null);
  }, []);

  const getRowDragProps = (stack) => ({
    draggable: !disabled,
    onDragEnd: clearDragState,
    onDragStart: (event) => {
      if (disabled) {
        event.preventDefault();
        return;
      }

      draggedStackRef.current = stack;
      setDraggedStack(stack);
      setDropTargetId(null);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(ARMY_STACK_DRAG_DATA_TYPE, String(stack.id));
      event.dataTransfer.setData('text/plain', String(stack.name ?? ''));
    }
  });

  const getTreeDropProps = (groupId) => {
    const targetId = Number(groupId);
    const markAvailableTarget = (event) => {
      if (!draggedStackRef.current || !targetIds.has(targetId)) {
        return;
      }

      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setDropTargetId(targetId);
    };

    return {
      onDragEnter: markAvailableTarget,
      onDragOver: markAvailableTarget,
      onDragLeave: (event) => {
        if (event.currentTarget.contains(event.relatedTarget)) {
          return;
        }

        setDropTargetId((currentTargetId) => (currentTargetId === targetId ? null : currentTargetId));
      },
      onDrop: (event) => {
        const stack = draggedStackRef.current;
        const isAllowed = Boolean(stack) && targetIds.has(targetId);
        clearDragState();

        if (!isAllowed) {
          return;
        }

        event.preventDefault();
        onDropStack(stack, targetId);
      }
    };
  };

  const resolveDropState = (groupId) => {
    if (!draggedStack) {
      return 'idle';
    }

    const targetId = Number(groupId);

    if (!targetIds.has(targetId)) {
      return 'blocked';
    }

    return dropTargetId === targetId ? 'active' : 'available';
  };

  return { getRowDragProps, getTreeDropProps, isDragging: Boolean(draggedStack), resolveDropState };
}

export default useArmyStackDrag;
