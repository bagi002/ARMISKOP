import { useMemo, useRef, useState } from 'react';
import { applyGeographyBrush, brushCellsAt } from '../utils/geographyEditUi';

// Potez cetke nad rucnom geografijom (REQ-SW-594): celije poteza se skupljaju i prikazuju dok traje,
// a primjenjuju se jednom kad se pusti dugme (jedan korak u istoriji, pa Ponisti vraca cijeli potez).
function useGeographyBrush({ geography, mode, radius, activeKey, onApply }) {
  const [strokeCells, setStrokeCells] = useState([]);
  const [hoverCells, setHoverCells] = useState([]);
  const strokeRef = useRef(null);
  const hoverCenterRef = useRef(null);
  const latest = useRef(null);
  latest.current = { geography, mode, radius, activeKey, onApply };

  const paint = useMemo(() => {
    const collect = (point) => brushCellsAt(latest.current.geography, point, latest.current.radius);
    const extend = (point) => {
      const stroke = strokeRef.current;
      const before = stroke.size;
      collect(point).forEach((cell) => stroke.add(cell));
      if (stroke.size !== before) setStrokeCells([...stroke]);
    };
    return {
      onStrokeStart: (point) => {
        strokeRef.current = new Set();
        extend(point);
      },
      onStrokeMove: (point) => {
        if (strokeRef.current) extend(point);
      },
      onStrokeEnd: () => {
        const cells = strokeRef.current ? [...strokeRef.current] : [];
        strokeRef.current = null;
        setStrokeCells([]);
        const { geography: base, mode: strokeMode, activeKey: key, onApply: apply } = latest.current;
        if (cells.length && base) apply(applyGeographyBrush(base, cells, strokeMode, key));
      },
      onHover: (point) => {
        const cells = point ? collect(point) : [];
        const center = cells[0] ?? null;
        if (center === hoverCenterRef.current) return;
        hoverCenterRef.current = center;
        setHoverCells(cells);
      }
    };
  }, []);

  return { paint, strokeCells, hoverCells };
}

export default useGeographyBrush;
