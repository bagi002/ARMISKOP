import { forwardRef } from 'react';
import HudPopover from '../shell/HudPopover';
import MapBranchFilter from './MapBranchFilter';
import MapReplayButton from './MapReplayButton';
import ScreenHelp from '../tutorial/ScreenHelp';
import { TOUR } from '../../tutorial/tutorialTargets';

const MapCommand = forwardRef(function MapCommand({ active, onClick, children, ...props }, ref) {
  return (
    <button ref={ref} type="button" className="ks-map-command" aria-pressed={active} onClick={onClick} {...props}>
      {children}
    </button>
  );
});

function MapDeskToolbar({ view, cityCount, hasConfederations, onToggleUnits, onBranchChange, airBaseBuilder, canBuildAirBase, fogLabel, onGoHome, onShowAll, finder }) {
  return (
    <div className="ks-map-toolbar" role="toolbar" aria-label="Alati mape" data-tour={TOUR.mapTools}>
      <div className="ks-map-control-group" role="group" aria-label="Snalaženje">
        <MapCommand ref={finder.openerRef} onClick={finder.toggle} aria-expanded={finder.isOpen} data-map-control="finder"
          aria-label="Pronađi" title="Pronađi državu ili grad tastaturom">Pronađi</MapCommand>
        {onGoHome ? <MapCommand onClick={onGoHome} title="Centriraj na glavni grad moje države">Moja država</MapCommand> : null}
        <MapCommand onClick={onShowAll} title="Prikaži cijelu mapu">Cijela mapa</MapCommand>
        <MapReplayButton className="ks-map-command" />
      </div>
      <div className="ks-map-control-group">
        <label className="ks-map-layer-label">Sloj
          <select value={view.mode} onChange={(event) => view.setMode(event.target.value)} aria-label="Sloj karte">
            <option value="states">Države</option>
            {hasConfederations ? <option value="confederations">Konfederacije</option> : null}
            <option value="nationalities">Nacionalnosti</option>
          </select>
        </label>
        <HudPopover className="ks-map-view-popover" trigger="Prikaz" title="Prikaz karte">
          {() => (
            <div className="ks-map-view-options">
              {cityCount ? <label><input type="checkbox" checked={view.areCitiesVisible} onChange={view.toggleCities} /> Gradovi ({cityCount})</label> : null}
              {cityCount ? <label><input type="checkbox" checked={view.areCityBordersVisible} onChange={view.toggleCityBorders} /> Granice opština</label> : null}
              <label><input type="checkbox" checked={view.areDetailsVisible} onChange={view.toggleDetails} /> Rijeke, šume i putevi</label>
            </div>
          )}
        </HudPopover>
      </div>
      <div className="ks-map-control-group" role="group" aria-label="Vojni slojevi" data-ui-variant="stab">
        <MapCommand active={view.areUnitsVisible} onClick={onToggleUnits} data-map-control="units">Jedinice</MapCommand>
        <div className="ks-map-branch" role="group" aria-label="Vid vojske na mapi">
          <MapBranchFilter branch={view.unitBranch} isDisabled={!view.areUnitsVisible} onChange={onBranchChange} />
        </div>
        {canBuildAirBase ? <MapCommand active={airBaseBuilder.isActive} onClick={airBaseBuilder.toggle}
          data-map-control="base">{airBaseBuilder.isActive ? 'Prekini gradnju' : 'Gradi bazu'}</MapCommand> : null}
      </div>
      <div className="ks-map-control-group ks-map-legend-tools">
        {fogLabel ? <span className="ks-map-fog" title="Prikazuju se samo predmeti dostupni izabranom igraču">{fogLabel}</span> : null}
        <MapCommand active={view.isLegendVisible} onClick={view.toggleLegend} data-map-control="legend">Legenda</MapCommand>
        <ScreenHelp />
      </div>
    </div>
  );
}

export default MapDeskToolbar;
