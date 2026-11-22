import { useEffect, useRef, useState } from 'react';

const DRAG_CLICK_THRESHOLD_PX = 5;
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"], [data-army-drag-source="true"]';

// Prevlačenje pozadine skroluje org-chart; ne aktivira se na dugmadima/kartici čvora, a pointer
// se uvijek čisti na window pointerup/cancel da modal ne ostavi zaglavljen grab (REQ-SW-502).
function useDragScroll() {
  const scrollRef = useRef(null);
  const dragStateRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const clearDrag = (pointerId) => {
    const container = scrollRef.current;
    const dragState = dragStateRef.current;

    if (!dragState) {
      return;
    }

    if (pointerId != null && dragState.pointerId !== pointerId) {
      return;
    }

    if (container?.hasPointerCapture?.(dragState.pointerId)) {
      try {
        container.releasePointerCapture(dragState.pointerId);
      } catch (_error) {
        // Capture je već pušten (npr. lostpointercapture).
      }
    }

    dragStateRef.current = null;
    setIsDragging(false);
  };

  useEffect(() => {
    const endDrag = (event) => clearDrag(event.pointerId);
    const clearAll = () => clearDrag();
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', clearAll);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', clearAll);
      clearDrag();
    };
  }, []);

  const handlePointerDown = (event) => {
    const container = scrollRef.current;

    if (!container || event.pointerType !== 'mouse' || event.button !== 0) {
      return;
    }

    if (event.target?.closest?.(INTERACTIVE_SELECTOR)) {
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
      setIsDragging(true);

      if (!container.hasPointerCapture(event.pointerId)) {
        container.setPointerCapture(event.pointerId);
      }
    }

    container.scrollLeft = dragState.scrollLeft - deltaX;
    container.scrollTop = dragState.scrollTop - deltaY;
  };

  const handleLostPointerCapture = (event) => {
    clearDrag(event.pointerId);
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
      onLostPointerCapture: handleLostPointerCapture,
      onPointerCancel: (event) => clearDrag(event.pointerId),
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: (event) => clearDrag(event.pointerId)
    },
    isDragging,
    scrollRef
  };
}

export default useDragScroll;
