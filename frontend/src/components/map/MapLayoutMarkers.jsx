import { useRef, useState } from 'react';

function toSvgPoint(bounds, anchor) {
  return { x: bounds.minX + anchor.x * bounds.width, y: bounds.minY + anchor.y * bounds.height };
}

function toNormalized(bounds, point) {
  return { x: (point.x - bounds.minX) / bounds.width, y: (point.y - bounds.minY) / bounds.height };
}

// Oznake drzava: prevlacenje menja polozaj (granice se racunaju odmah),
// spustanje na drugu oznaku menja im mesta, zakljucana oznaka se ne pomera.
function MapLayoutMarkers({ editor, entries, bounds, viewport, colorOf, unmetWishes }) {
  const dragRef = useRef(null);
  const [dragState, setDragState] = useState(null);
  const { anchors, locked } = editor.state;
  const scale = viewport.viewBox.width;
  const radius = scale * 0.011;
  const visible = entries.filter((entry) => anchors[entry.key]);

  const findSwapTarget = (key, point) => visible.find((entry) => {
    if (entry.key === key || locked.includes(entry.key)) return false;
    const other = toSvgPoint(bounds, anchors[entry.key]);
    return Math.hypot(other.x - point.x, other.y - point.y) < radius * 2.2;
  })?.key ?? null;

  const handlePointerDown = (event, key) => {
    event.stopPropagation();
    editor.setHighlightKey(key);
    if (locked.includes(key)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { key, start: anchors[key], moved: false };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const point = viewport.clientToSvg(event.clientX, event.clientY);
    if (!point) return;
    if (!drag.moved) {
      drag.moved = true;
      editor.actions.beginDrag();
    }
    const swapTarget = findSwapTarget(drag.key, point);
    setDragState({ key: drag.key, swapTarget });
    if (!swapTarget) editor.actions.dragAnchor(drag.key, toNormalized(bounds, point));
  };

  const handlePointerUp = (event) => {
    event.stopPropagation();
    const drag = dragRef.current;
    dragRef.current = null;
    setDragState(null);
    if (!drag?.moved) return;
    const point = viewport.clientToSvg(event.clientX, event.clientY);
    const target = point ? findSwapTarget(drag.key, point) : null;
    if (target) editor.actions.completeSwap(drag.key, target, drag.start);
  };

  return (
    <g className="map-layout-markers">
      {unmetWishes.filter(({ left, right }) => anchors[left] && anchors[right]).map(({ left, right }) => {
        const a = toSvgPoint(bounds, anchors[left]);
        const b = toSvgPoint(bounds, anchors[right]);
        return <line key={`${left}-${right}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="map-wish-line" />;
      })}
      {visible.map((entry) => {
        const point = toSvgPoint(bounds, anchors[entry.key]);
        const isLocked = locked.includes(entry.key);
        const isHighlighted = editor.highlightKey === entry.key;
        const isSwapTarget = dragState?.swapTarget === entry.key;
        return (
          <g
            key={entry.key}
            transform={`translate(${point.x} ${point.y})`}
            className={`map-marker ${isLocked ? 'locked' : ''} ${isHighlighted ? 'highlighted' : ''} ${isSwapTarget ? 'swap-target' : ''} ${dragState?.key === entry.key ? 'dragging' : ''}`}
            onPointerDown={(event) => handlePointerDown(event, entry.key)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerEnter={() => editor.setHighlightKey(entry.key)}
            onPointerLeave={() => !dragRef.current && editor.setHighlightKey(null)}
          >
            <title>{isLocked ? `${entry.name} (zaključano)` : `${entry.name} - prevuci za pomjeranje, spusti na drugu državu za zamjenu`}</title>
            {isSwapTarget ? <circle r={radius * 2.1} className="map-marker-swap-ring" /> : null}
            <circle r={radius * 1.45} className="map-marker-halo" />
            <circle r={radius} fill={colorOf(entry.key)} className="map-marker-dot" />
            {isLocked ? (
              <text className="map-marker-lock" fontSize={radius * 1.2} y={radius * 0.42}>🔒</text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

export default MapLayoutMarkers;
