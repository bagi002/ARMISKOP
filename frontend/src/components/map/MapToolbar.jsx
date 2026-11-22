import { formatMapInfo } from '../../utils/mapScreenUi';

function ToolToggle({ isOn, onClick, title, children }) {
  return (
    <button type="button" className={`map-tool${isOn ? ' is-on' : ''}`} onClick={onClick} aria-pressed={isOn} title={title}>
      {children}
    </button>
  );
}

// Traka alata mape (REQ-SW-586): plutajuca, u mono fontu; prikaz drzava/konfederacija i prekidaci slojeva.
// Igrac (REQ-SW-616): "Moja drzava" centrira mapu na moju drzavu; oznaka magle rata kada je ukljucena (SP/MP).
function MapToolbar({ record, view, cityCount, hasConfederations, airBaseBuilder, canBuildAirBase, fogLabel = null, onGoHome = null }) {
  return (
    <div className="map-toolbar" role="toolbar" aria-label="Alati mape">
      {onGoHome ? (
        <button type="button" className="map-tool map-tool-home" onClick={onGoHome} title="Centriraj mapu na glavni grad moje drzave">Moja drzava</button>
      ) : null}

      {hasConfederations ? (
        <div className="map-tool-group" role="radiogroup" aria-label="Prikaz">
          {[['states', 'Drzave'], ['confederations', 'Konfederacije']].map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={view.mode === value}
              className={`map-tool${view.mode === value ? ' is-on' : ''}`} onClick={() => view.setMode(value)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {cityCount > 0 ? <ToolToggle isOn={view.areCitiesVisible} onClick={view.toggleCities} title="Gradovi na mapi">Gradovi {cityCount}</ToolToggle> : null}
      <ToolToggle isOn={view.areDetailsVisible} onClick={view.toggleDetails} title="Rijeke, sume, putevi i naselja">Detalji</ToolToggle>
      {canBuildAirBase ? (
        <ToolToggle isOn={airBaseBuilder.isActive} onClick={airBaseBuilder.toggle} title="Nova vazduhoplovna baza na celiji tvoje drzave van grada">
          {airBaseBuilder.isActive ? 'Prekini gradnju baze' : `Gradi bazu${record.airBases?.length ? ` (${record.airBases.length})` : ''}`}
        </ToolToggle>
      ) : null}
      <ToolToggle isOn={view.isLegendVisible} onClick={view.toggleLegend} title="Legenda drzava i vlasnika">Legenda</ToolToggle>
      {fogLabel ? <span className="map-tool-info map-tool-fog" title="Tudje jedinice, baze i bitke vidis samo u vidokrugu svojih drzava, jedinica i baza">{fogLabel}</span> : null}
      <span className="map-tool-info">{formatMapInfo(record.map)}</span>
    </div>
  );
}

export default MapToolbar;
