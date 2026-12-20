import { useEffect, useMemo, useRef } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildCityPanel, buildStatePanel } from '../../utils/mapScreenUi';
import StateOwnerChip from '../StateOwnerChip';
import MapDetailLink from './MapDetailLink';
import MapCityMobilizeActions from './MapCityMobilizeActions';
import MapDetailPanel from './MapDetailPanel';

// Sazetak izabrane drzave ili grada sa glavnom radnjom (REQ-SW-586, REQ-SW-955); zatvara se sa Esc.
// resolveReturnTo() cita posljednju kameru u trenutku upotrebe (REQ-SW-1204): pomjeranje mape ne iscrtava panel ponovo,
// pa se link osvjezava kad mis ili fokus dodju na dugme, a klik uvijek vodi sa trenutnom kamerom.
function MapSelectionPanel({ selection, record, legend, simulationId, resolveReturnTo = () => null, focusRequest = 0, onClose, onMobilized = null }) {
  const panelRef = useRef(null);
  const { ownsState, ownsCityState } = useMultiplayer();
  const panel = useMemo(() => {
    if (!selection) return null;
    if (selection.kind === 'city') return buildCityPanel({ city: selection.city, states: record.states, ownsState: ownsCityState, simulationId });
    return buildStatePanel({ stateKey: selection.stateKey, states: record.states, legend, cities: record.cities, ownsState, simulationId });
  }, [selection, record, legend, ownsState, ownsCityState, simulationId]);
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
        <MapDetailLink variant="primary" size="small" to={panel.to} resolveReturnTo={resolveReturnTo}>
          {selection.kind === 'city' ? 'Otvori grad' : (panel.isOwned ? 'Otvori državu' : 'Diplomatski pregled')}
        </MapDetailLink>
      ) : (
        <p className="map-float-note">
          {selection.kind === 'city' ? 'Tuđa teritorija' : 'Tuđa država'}: detalje vodi njen vlasnik.
        </p>
      )}
      {selection.kind === 'city' ? (
        <MapCityMobilizeActions simulationId={simulationId} city={selection.city} cityOwned={panel.isOwned}
          returnTo={resolveReturnTo()} onMobilized={onMobilized} />
      ) : null}
    </MapDetailPanel>
  );
}

export default MapSelectionPanel;
