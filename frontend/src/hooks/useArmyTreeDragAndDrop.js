import { useCallback, useEffect, useRef, useState } from 'react';
import { ARMY_ROOT_NODE_ID, resolveArmyTreeDropError } from '../utils/armyCommandCenterUi';

const ARMY_GROUP_DRAG_DATA_TYPE = 'application/x-armiskop-army-group';

function normalizeTargetNodeId(targetNodeId) {
  return targetNodeId === ARMY_ROOT_NODE_ID ? ARMY_ROOT_NODE_ID : Number(targetNodeId);
}

function resolveTargetParentGroupId(targetNodeId) {
  return targetNodeId === ARMY_ROOT_NODE_ID ? null : Number(targetNodeId);
}

function useArmyTreeDragAndDrop({ disabled = false, index, onMoveGroup }) {
  const draggedGroupIdRef = useRef(null);
  const [draggedGroupId, setDraggedGroupId] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);

  const clearDragState = useCallback(() => {
    draggedGroupIdRef.current = null;
    setDraggedGroupId(null);
    setDropTargetId(null);
  }, []);

  useEffect(() => {
    if (disabled || (draggedGroupId !== null && !index.groupsById.has(draggedGroupId))) {
      clearDragState();
    }
  }, [clearDragState, disabled, draggedGroupId, index]);

  const resolveDropError = (targetNodeId) => {
    const sourceGroupId = draggedGroupIdRef.current;

    if (disabled || sourceGroupId === null) {
      return 'Premještanje trenutno nije dostupno.';
    }

    return resolveArmyTreeDropError(index, sourceGroupId, resolveTargetParentGroupId(targetNodeId));
  };

  const getDragSourceProps = (groupId) => ({
    draggable: !disabled,
    'data-army-drag-source': 'true',
    onDragEnd: clearDragState,
    onDragStart: (event) => {
      if (disabled) {
        event.preventDefault();
        return;
      }

      const normalizedGroupId = Number(groupId);
      draggedGroupIdRef.current = normalizedGroupId;
      setDraggedGroupId(normalizedGroupId);
      setDropTargetId(null);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(ARMY_GROUP_DRAG_DATA_TYPE, String(normalizedGroupId));
      event.dataTransfer.setData('text/plain', String(normalizedGroupId));
    }
  });

  const getDropTargetProps = (targetNodeId) => {
    const normalizedTargetNodeId = normalizeTargetNodeId(targetNodeId);
    const markAvailableTarget = (event) => {
      if (resolveDropError(targetNodeId)) {
        event.dataTransfer.dropEffect = 'none';
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      setDropTargetId(normalizedTargetNodeId);
    };

    return {
      'data-army-drop-target': String(normalizedTargetNodeId),
      onDragEnter: markAvailableTarget,
      onDragOver: markAvailableTarget,
      onDragLeave: (event) => {
        if (event.currentTarget.contains(event.relatedTarget)) {
          return;
        }

        setDropTargetId((currentTargetId) =>
          currentTargetId === normalizedTargetNodeId ? null : currentTargetId
        );
      },
      onDrop: async (event) => {
        event.preventDefault();
        event.stopPropagation();

        const sourceGroupId = draggedGroupIdRef.current;
        const targetParentGroupId = resolveTargetParentGroupId(targetNodeId);
        const dropError = resolveDropError(targetNodeId);
        clearDragState();

        if (sourceGroupId === null || dropError) {
          return;
        }

        await onMoveGroup(sourceGroupId, targetParentGroupId);
      }
    };
  };

  const resolveDropTargetState = (targetNodeId) => {
    if (draggedGroupId === null) {
      return 'idle';
    }

    if (resolveDropError(targetNodeId)) {
      return 'blocked';
    }

    return dropTargetId === normalizeTargetNodeId(targetNodeId) ? 'active' : 'available';
  };

  return { draggedGroupId, getDragSourceProps, getDropTargetProps, resolveDropTargetState };
}

export default useArmyTreeDragAndDrop;
