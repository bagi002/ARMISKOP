import { useRef } from 'react';
import MapZoomControls from './MapZoomControls';

// Okvir mape: more, zum/pomeranje i kontrole. Klik na pozadinu (bez
// pomeranja) prosledjuje se kao onMapClick sa SVG koordinatama. Sa paint
// (cetka) levo dugme crta potez, a Shift + prevlacenje pomera mapu.
function MapSvgFrame({ viewport, onMapClick = null, paint = null, className = '', ariaLabel, children, overlay = null, defs = null }) {
  const strokeRef = useRef(false);
  const { viewBox } = viewport;
  if (!viewBox) return <div className={`map-frame ${className}`} />;

  const toPoint = (event) => viewport.clientToSvg(event.clientX, event.clientY);

  const handlePointerDown = (event) => {
    if (paint && event.button === 0 && !event.shiftKey) {
      strokeRef.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      const point = toPoint(event);
      if (point) paint.onStrokeStart(point);
      return;
    }
    viewport.panHandlers.onPointerDown(event);
  };

  const handlePointerMove = (event) => {
    const point = paint ? toPoint(event) : null;
    if (strokeRef.current) {
      if (point) paint.onStrokeMove(point);
    } else {
      viewport.panHandlers.onPointerMove(event);
    }
    paint?.onHover?.(point);
  };

  const handlePointerUp = (event) => {
    if (strokeRef.current) {
      strokeRef.current = false;
      paint?.onStrokeEnd?.();
      return;
    }
    const moved = viewport.endPan();
    if (!moved && onMapClick) onMapClick(toPoint(event), event);
  };

  const handlePointerCancel = () => {
    if (strokeRef.current) paint?.onStrokeEnd?.();
    strokeRef.current = false;
    viewport.endPan();
  };

  return (
    <div className={`map-frame ${className}`}>
      <svg
        ref={viewport.svgRef}
        className="map-svg"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={() => paint?.onHover?.(null)}
      >
        {defs}
        <rect
          x={viewBox.x - viewBox.width}
          y={viewBox.y - viewBox.height}
          width={viewBox.width * 3}
          height={viewBox.height * 3}
          className="map-sea"
        />
        {children}
      </svg>
      <MapZoomControls viewport={viewport} />
      {overlay}
    </div>
  );
}

export default MapSvgFrame;
