function MapZoomControls({ viewport }) {
  return (
    <div className="map-zoom-controls" role="group" aria-label="Zum mape">
      <button type="button" onClick={viewport.zoomIn} title="Uvecaj (tockic misa)" aria-label="Uvecaj">+</button>
      <button type="button" onClick={viewport.zoomOut} title="Umanji" aria-label="Umanji">−</button>
      <button type="button" onClick={viewport.fit} title="Prikazi celu mapu" aria-label="Prikazi sve">⤢</button>
    </div>
  );
}

export default MapZoomControls;
