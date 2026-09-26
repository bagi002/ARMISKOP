import MapZoomControls from './MapZoomControls';

// Okvir mape: more, zum/pomeranje i kontrole. Klik na pozadinu (bez
// pomeranja) prosledjuje se kao onMapClick sa SVG koordinatama.
function MapSvgFrame({ viewport, onMapClick = null, className = '', ariaLabel, children, overlay = null, defs = null }) {
  const { viewBox } = viewport;
  if (!viewBox) return <div className={`map-frame ${className}`} />;

  const handlePointerUp = (event) => {
    const moved = viewport.endPan();
    if (!moved && onMapClick) onMapClick(viewport.clientToSvg(event.clientX, event.clientY), event);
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
        onPointerDown={viewport.panHandlers.onPointerDown}
        onPointerMove={viewport.panHandlers.onPointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => viewport.endPan()}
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
