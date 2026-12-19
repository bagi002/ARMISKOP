function MapZoomControls({ viewport }) {
  return (
    <div className="map-zoom-controls" role="group" aria-label="Zum mape">
      <button type="button" onClick={viewport.zoomIn} title="Uvećaj (točkić miša)" aria-label="Uvećaj">+</button>
      <button type="button" onClick={viewport.zoomOut} title="Umanji" aria-label="Umanji">−</button>
      <button type="button" onClick={viewport.fit} title="Prikaži cijelu mapu" aria-label="Prikaži sve">⤢</button>
    </div>
  );
}

export default MapZoomControls;
