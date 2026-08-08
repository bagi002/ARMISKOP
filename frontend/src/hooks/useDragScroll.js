import { useRef, useState } from 'react';

const DRAG_CLICK_THRESHOLD_PX = 5;

function useDragScroll() {
  const scrollRef = useRef(null);
  const dragStateRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const handlePointerDown = (event) => {
    const container = scrollRef.current;
    const isArmyNodeDragSource = Boolean(event.target?.closest?.('[data-army-drag-source="true"]'));

    if (!container || isArmyNodeDragSource || event.pointerType !== 'mouse' || event.button !== 0) {
      return;
    }

    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop
    };
    suppressClickRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (event) => {
    const container = scrollRef.current;
    const dragState = dragStateRef.current;

    if (!container || !dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;

    if (Math.abs(deltaX) > DRAG_CLICK_THRESHOLD_PX || Math.abs(deltaY) > DRAG_CLICK_THRESHOLD_PX) {
      suppressClickRef.current = true;

      if (!container.hasPointerCapture(event.pointerId)) {
        container.setPointerCapture(event.pointerId);
      }
    }

    container.scrollLeft = dragState.scrollLeft - deltaX;
    container.scrollTop = dragState.scrollTop - deltaY;
  };

  const stopDragging = (event) => {
    const container = scrollRef.current;
    const dragState = dragStateRef.current;

    if (!dragState) {
      return;
    }

    if (container && container.hasPointerCapture(event.pointerId)) {
      container.releasePointerCapture(event.pointerId);
    }

    dragStateRef.current = null;
    setIsDragging(false);
  };

  const handleClickCapture = (event) => {
    if (!suppressClickRef.current) {
      return;
    }

    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    dragHandlers: {
      onClickCapture: handleClickCapture,
      onPointerCancel: stopDragging,
      onPointerDown: handlePointerDown,
      onPointerLeave: stopDragging,
      onPointerMove: handlePointerMove,
      onPointerUp: stopDragging
    },
    isDragging,
    scrollRef
  };
}

export default useDragScroll;
