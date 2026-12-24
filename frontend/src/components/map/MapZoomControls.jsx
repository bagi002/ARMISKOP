function MapZoomControls({ viewport }) {
  return (
    <div className="map-zoom-controls" role="group" aria-label="Zum mape">
      <button type="button" onClick={viewport.zoomIn} title="Uvećaj (točkić miša)" aria-label="Uvećaj">+</button>
      <button type="button" onClick={viewport.zoomOut} title="Umanji" aria-label="Umanji">−</button>
      <button type="button" onClick={viewport.fit} title="Cijela mapa" aria-label="Cijela mapa">⤢</button>
    </div>
  );
}

export default MapZoomControls;
