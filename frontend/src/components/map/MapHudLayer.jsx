import MapEntityFinder from './MapEntityFinder';
import MapLegend from './MapLegend';

function MapHudLayer({ toolbar, view, record, legend, model, areUnitsVisible, nodes, highlightKey, onHover,
  onCloseLegend, desk, modeHint, finder, detail, inspector }) {
  return (
    <div className="map-hud">
      {toolbar}
      {view.isLegendVisible ? (
        <MapLegend entries={legend} highlightKey={highlightKey} onHover={onHover} map={record.map} hasHatch={model.hatchPaths.length > 0}
          hasBattles={(record.battles?.length ?? 0) > 0} hasFog={Boolean(record.fog)}
          expandMilitary={!desk} hasGuerrilla={areUnitsVisible && nodes.some((node) => node.isGuerrilla)} onClose={onCloseLegend} />
      ) : null}
      {modeHint ? <p className="map-mode-hint" role="status" data-ui-variant="stab">{modeHint} <span>Esc prekida.</span></p> : null}
      <div className="map-detail-slot" ref={inspector}>
        {finder.isOpen ? <MapEntityFinder finder={finder} /> : null}
        <div className="map-detail-current" hidden={finder.isOpen}>{detail}</div>
      </div>
    </div>
  );
}

export default MapHudLayer;
