import { useMemo, useRef, useState } from 'react';
import { cellCenterX, cellCenterY, createHexGrid } from '../utils/mapEngine.js';
import { findNearestFreeCityCell } from '../utils/simulationCreationCitiesUi';

// Prevlacenje grada na celiju iste drzave; pomeranje se potvrdjuje pri pustanju.
function useCityMarkerDrag({ viewport, result, markers, onMove }) {
  const dragRef = useRef(null);
  const [preview, setPreview] = useState(null);

  const displayedMarkers = useMemo(() => {
    if (!preview || !result) return markers;
    const grid = createHexGrid(result.cols, result.rows);
    return markers.map((marker) => (marker.id === preview.id
      ? { ...marker, cell: preview.cell, x: cellCenterX(grid, preview.cell), y: cellCenterY(grid, preview.cell) }
      : marker));
  }, [markers, preview, result]);

  const finish = () => {
    dragRef.current = null;
    setPreview(null);
  };

  const getMarkerProps = (marker) => ({
    onPointerDown: (event) => {
      event.stopPropagation();
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      const occupied = new Set(markers.filter((other) => other.id !== marker.id).map((other) => other.cell));
      dragRef.current = { marker, occupied, cell: marker.cell };
    },
    onPointerMove: (event) => {
      const drag = dragRef.current;
      const point = drag ? viewport.clientToSvg(event.clientX, event.clientY) : null;
      if (!point) return;
      const cell = findNearestFreeCityCell(result, drag.marker.ownerKey, point, drag.occupied);
      if (cell === undefined || cell === drag.cell) return;
      drag.cell = cell;
      setPreview({ id: drag.marker.id, cell });
    },
    onPointerUp: (event) => {
      event.stopPropagation();
      const drag = dragRef.current;
      finish();
      if (drag && drag.cell !== drag.marker.cell) onMove(drag.marker, drag.cell);
    },
    onPointerCancel: finish
  });

  return { displayedMarkers, getMarkerProps, draggingId: preview?.id ?? null };
}

export default useCityMarkerDrag;
