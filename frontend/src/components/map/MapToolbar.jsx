import MapBranchFilter from './MapBranchFilter';
import MapDeskToolbar from './MapDeskToolbar';
import MapReplayButton from './MapReplayButton';
import { TOUR } from '../../tutorial/tutorialTargets';

function ToolToggle({ isOn, onClick, title, children, ...rest }) {
  return (
    <button type="button" className={`map-tool${isOn ? ' is-on' : ''}`} onClick={onClick} aria-pressed={isOn} title={title} {...rest}>
      {children}
    </button>
  );
}

// Traka alata mape (REQ-SW-586, REQ-SW-955): snalazenje, prikaz, slojevi i legenda su u Atlasu, a vojna grupa u Stabu.
// Igrac (REQ-SW-616): "Moja država" centrira mapu na moju drzavu; oznaka magle rata kada je ukljucena (SP/MP).
// REQ-SW-691 / REQ-SW-696: Nacionalnosti (tezinski etnicki sloj) i granice opstina.
function MapToolbar({ desk, ...props }) {
  if (desk) return <MapDeskToolbar {...props} />;
  const { record, view, cityCount, hasConfederations, onToggleUnits, onBranchChange, airBaseBuilder, canBuildAirBase, fogLabel, onGoHome, finder } = props;
  const modes = [
    ['states', 'Države'],
    ...(hasConfederations ? [['confederations', 'Konfederacije']] : []),
    ['nationalities', 'Nacionalnosti']
  ];
  return (
    <div className="map-toolbar" role="toolbar" aria-label="Alati mape" data-tour={TOUR.mapTools}>
      {onGoHome || finder ? (
        <div className="map-tool-group" role="group" aria-label="Snalaženje">
          {onGoHome ? (
            <button type="button" className="map-tool" onClick={onGoHome} title="Centriraj mapu na glavni grad moje države">Moja država</button>
          ) : null}
          {finder ? (
            <button type="button" ref={finder.openerRef} className={`map-tool${finder.isOpen ? ' is-on' : ''}`} onClick={finder.toggle}
              aria-expanded={finder.isOpen} title="Pretraži države i gradove tastaturom i izaberi ih bez miša">Pronađi</button>
          ) : null}
          <MapReplayButton className="map-tool" />
        </div>
      ) : null}

      <div className="map-tool-group" role="radiogroup" aria-label="Prikaz">
        {modes.map(([value, label]) => (
          <button key={value} type="button" role="radio" aria-checked={view.mode === value}
            className={`map-tool${view.mode === value ? ' is-on' : ''}`} onClick={() => view.setMode(value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="map-tool-group" role="group" aria-label="Slojevi">
        {cityCount > 0 ? <ToolToggle isOn={view.areCitiesVisible} onClick={view.toggleCities} title="Gradovi na mapi">Gradovi {cityCount}</ToolToggle> : null}
        {cityCount > 0 ? (
          <ToolToggle isOn={view.areCityBordersVisible} onClick={view.toggleCityBorders} title="Granice opština (gradova) na mapi">Opštine</ToolToggle>
        ) : null}
        <ToolToggle isOn={view.areDetailsVisible} onClick={view.toggleDetails} title="Rijeke, šume, putevi i naselja">Detalji</ToolToggle>
      </div>

      <div className="map-tool-group is-military" role="group" aria-label="Vojni slojevi" data-ui-variant="stab">
        <ToolToggle isOn={view.areUnitsVisible} onClick={onToggleUnits} title="Prikaži ili sakrij jedinice na mapi">Jedinice</ToolToggle>
        <MapBranchFilter className="map-tool" branch={view.unitBranch} isDisabled={!view.areUnitsVisible} onChange={onBranchChange} />
        {canBuildAirBase ? (
          <ToolToggle isOn={airBaseBuilder.isActive} onClick={airBaseBuilder.toggle} title="Nova vazduhoplovna baza na ćeliji tvoje države van grada">
            {airBaseBuilder.isActive ? 'Prekini gradnju' : `Gradi bazu${record.airBases?.length ? ` (${record.airBases.length})` : ''}`}
          </ToolToggle>
        ) : null}
        {fogLabel ? <span className="map-tool-info" title="Tuđe jedinice, baze i bitke vidiš samo u vidokrugu svojih država, jedinica i baza">{fogLabel}</span> : null}
      </div>

      <div className="map-tool-group">
        <ToolToggle isOn={view.isLegendVisible} onClick={view.toggleLegend} title="Legenda država i vojnih oznaka">Legenda</ToolToggle>
      </div>
    </div>
  );
}

export default MapToolbar;
