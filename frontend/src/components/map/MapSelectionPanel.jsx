import { useEffect, useMemo, useRef } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { withReturnPath } from '../../utils/cityReturnPath';
import { buildCityPanel, buildStatePanel } from '../../utils/mapScreenUi';
import StateOwnerChip from '../StateOwnerChip';
import { GameButton } from '../ui';
import MapDetailPanel from './MapDetailPanel';

// Sazetak izabrane drzave ili grada sa glavnom radnjom (REQ-SW-586, REQ-SW-955); zatvara se sa Esc.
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
    <MapDetailPanel
      panelRef={panelRef} className="map-selection-panel" label={panel.title} eyebrow={panel.eyebrow} onClose={onClose}
      title={<>{panel.title} <StateOwnerChip stateId={panel.stateId} /></>}
      mark={<span className="map-float-swatch" style={{ background: panel.color ?? 'var(--ui-dim)' }} aria-hidden="true" />}
    >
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
          {selection.kind === 'city' ? 'Otvori grad' : (panel.isOwned ? 'Otvori državu' : 'Diplomatski pregled')}
        </GameButton>
      ) : (
        <p className="map-float-note">
          {selection.kind === 'city' ? 'Tuđa teritorija' : 'Tuđa država'}: detalje vodi njen vlasnik.
        </p>
      )}
    </MapDetailPanel>
  );
}

export default MapSelectionPanel;
