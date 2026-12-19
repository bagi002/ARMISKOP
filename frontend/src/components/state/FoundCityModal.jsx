import { useMemo, useState } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import { foundSimulationCity } from '../../api/simulationCityFoundApi';
import { buildPeaceMapContext } from '../../utils/peaceTerritoryUi';
import { buildPeaceOverlayPaths } from '../../utils/peaceTerritorySelectionUi';
import { brushLocalsAt, brushOutlinePolygons } from '../../utils/peaceMapBrushUi';
import PeaceTerritoryMap from '../map/PeaceTerritoryMap';
import WarModalShell from '../WarModalShell';
import { GameButton, LoadingState } from '../ui';

// Modal osnivanja grada: ime + jedan klik na drzanu praznu celiju (REQ-SW-542).
// Konfederacija smije na federalnoj ili clanickoj teritoriji.
function FoundCityModal({ simulationId, stateId, onClose, onCreated }) {
  const mapState = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(mapState.record), [mapState.record]);
  const [name, setName] = useState('');
  const [local, setLocal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const allowedHolders = useMemo(() => {
    const ids = new Set([Number(stateId)]);
    for (const state of mapState.record?.states ?? []) {
      if (Number(state.confederationId) === Number(stateId)) ids.add(Number(state.id));
    }
    return ids;
  }, [mapState.record, stateId]);

  const airBaseLocals = useMemo(() => {
    if (!context || !mapState.record?.airBases) return new Set();
    const byCell = context.domain.localByCell;
    return new Set(
      mapState.record.airBases
        .map((base) => byCell.get(Number(base.cell)))
        .filter((entry) => entry !== undefined)
    );
  }, [context, mapState.record]);

  const cityLocals = useMemo(() => {
    if (!context || !mapState.record?.cities) return new Set();
    const byCell = context.domain.localByCell;
    return new Set(
      mapState.record.cities
        .map((city) => byCell.get(Number(city.cell ?? city.map_cell)))
        .filter((entry) => entry !== undefined)
    );
  }, [context, mapState.record]);

  const isAllowed = (candidate) => {
    if (!context) return false;
    if (!allowedHolders.has(Number(context.holders[candidate]))) return false;
    if (cityLocals.has(candidate) || airBaseLocals.has(candidate)) return false;
    return true;
  };

  const handleMapClick = (point) => {
    if (busy || !context) return;
    const [picked] = brushLocalsAt(context, point, 0);
    if (picked === undefined) {
      setError('Klikni na kopno.');
      return;
    }
    if (!isAllowed(picked)) {
      setError(allowedHolders.size > 1
        ? 'Ćelija mora biti prazna i pod kontrolom konfederacije ili članice.'
        : 'Ćelija mora biti prazna i pod kontrolom ove države.');
      return;
    }
    setLocal(picked);
    setError('');
  };

  const submit = async () => {
    if (!name.trim() || local === null || !context) return;
    setBusy(true);
    try {
      const cell = Number(context.map.landCells[local]);
      const result = await foundSimulationCity(simulationId, stateId, { name: name.trim(), cell });
      setError('');
      onCreated?.(result);
      onClose?.();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  const selection = local === null ? [] : [local];
  const holderIds = [...allowedHolders];

  return (
    <WarModalShell
      kicker="Upravljanje"
      title="Osnuj grad"
      isBusy={busy}
      onClose={onClose}
      className="found-city-modal"
    >
      <div className="modal-body">
        <p className="ui-muted">
          {allowedHolders.size > 1
            ? 'Unesi ime i klikni na praznu ćeliju koju drži konfederacija ili članica (svoja ili okupirana).'
            : 'Unesi ime i klikni na praznu ćeliju koju drži ova država (svoja ili okupirana).'}
          {' '}Grad počinje bez stanovnika i infrastrukture; nema cijene.
        </p>
        <label className="field-block">
          <span>Naziv grada</span>
          <input value={name} onChange={(event) => setName(event.target.value)} disabled={busy} maxLength={80} />
        </label>
        {mapState.status === 'ready' && context ? (
          <PeaceTerritoryMap
            record={mapState.record}
            holders={context.holders}
            officials={context.officials}
            overlay={buildPeaceOverlayPaths(context, { selection })}
            involvedStateIds={holderIds}
            stateLegendIds={holderIds}
            legend={['selected']}
            onMapClick={handleMapClick}
            brushPolygons={brushOutlinePolygons(context, selection)}
            brushTone="add"
            ariaLabel="Izbor mjesta za novi grad"
          />
        ) : (
          <LoadingState message="Učitavanje mape…" />
        )}
        <p className="map-panel-status">
          {local === null ? 'Klikni ćeliju na mapi.' : `Izabrana ćelija #${context?.map.landCells[local]}.`}
        </p>
        {error ? <p className="form-message error">{error}</p> : null}
      </div>
      <div className="modal-actions">
        <GameButton variant="ghost" onClick={onClose} disabled={busy}>Odustani</GameButton>
        <GameButton variant="primary" disabled={busy || !name.trim() || local === null} onClick={submit}>
          Osnuj grad
        </GameButton>
      </div>
    </WarModalShell>
  );
}

export default FoundCityModal;
