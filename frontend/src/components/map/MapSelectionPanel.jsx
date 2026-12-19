import { useEffect, useMemo, useRef } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { withReturnPath } from '../../utils/cityReturnPath';
import { buildCityPanel, buildStatePanel } from '../../utils/mapScreenUi';
import StateOwnerChip from '../StateOwnerChip';
import { GameButton } from '../ui';

// Plutajuci panel izabrane drzave ili grada na mapi (REQ-SW-586); zatvara se sa Esc ili ✕.
function MapSelectionPanel({ selection, record, legend, simulationId, returnTo, focusRequest = 0, onClose }) {
  const panelRef = useRef(null);
  const { ownsState } = useMultiplayer();
  const panel = useMemo(() => {
    if (!selection) return null;
    if (selection.kind === 'city') return buildCityPanel({ city: selection.city, states: record.states, ownsState, simulationId });
    return buildStatePanel({ stateKey: selection.stateKey, states: record.states, legend, cities: record.cities, ownsState, simulationId });
  }, [selection, record, legend, ownsState, simulationId]);
  useEffect(() => { if (focusRequest) panelRef.current?.focus(); }, [focusRequest, panel?.title]);
  if (!panel) return null;

  return (
    <aside ref={panelRef} tabIndex={-1} className="map-float-panel map-selection-panel ui-panel is-chamfered" aria-label={panel.title}>
      <header className="map-float-head">
        <span className="map-float-swatch" style={{ background: panel.color ?? 'var(--ui-dim)' }} aria-hidden="true" />
        <div>
          <span className="ui-eyebrow">{panel.eyebrow}</span>
          <h3 className="ui-title">{panel.title} <StateOwnerChip stateId={panel.stateId} /></h3>
        </div>
        <button type="button" className="ui-modal-close" onClick={onClose} aria-label="Zatvori">ESC</button>
      </header>
      <dl className="map-float-facts">
        {panel.facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      {panel.to ? (
        <GameButton variant="primary" size="small" to={withReturnPath(panel.to, returnTo)}>
          {selection.kind === 'city' ? 'Otvori grad' : (panel.isOwned ? 'Otvori drzavu' : 'Diplomatski pregled')}
        </GameButton>
      ) : (
        <p className="map-float-note">
          Tudja {selection.kind === 'city' ? 'teritorija' : 'drzava'}: detalje vodi njen vlasnik.
        </p>
      )}
    </aside>
  );
}

export default MapSelectionPanel;
