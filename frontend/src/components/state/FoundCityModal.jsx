import { useMemo, useState } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import { foundSimulationCity } from '../../api/simulationCityFoundApi';
import { buildPeaceMapContext } from '../../utils/peaceTerritoryUi';
import { buildPeaceOverlayPaths } from '../../utils/peaceTerritorySelectionUi';
import { brushLocalsAt, brushOutlinePolygons } from '../../utils/peaceMapBrushUi';
import PeaceTerritoryMap from '../map/PeaceTerritoryMap';
import WarModalShell from '../WarModalShell';

// Modal osnivanja grada: ime + jedan klik na drzanu praznu celiju (REQ-SW-542).
function FoundCityModal({ simulationId, stateId, onClose, onCreated }) {
  const mapState = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(mapState.record), [mapState.record]);
  const [name, setName] = useState('');
  const [local, setLocal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
    if (Number(context.holders[candidate]) !== Number(stateId)) return false;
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
      setError('Celija mora biti prazna i pod kontrolom ove drzave.');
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

  return (
    <WarModalShell
      kicker="Upravljanje"
      title="Osnovaj grad"
      titleId="found-city-title"
      isBusy={busy}
      onClose={onClose}
      className="found-city-modal"
    >
      <div className="modal-body">
        <p className="muted-text">
          Unesi ime i klikni na praznu celiju koju drzi ova drzava (svoja ili okupirana). Grad pocinje bez
          stanovnika i infrastrukture; nema cene.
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
            involvedStateIds={[Number(stateId)]}
            stateLegendIds={[Number(stateId)]}
            legend={['selected']}
            onMapClick={handleMapClick}
            brushPolygons={brushOutlinePolygons(context, selection)}
            brushTone="add"
            ariaLabel="Izbor mesta za novi grad"
          />
        ) : (
          <p className="muted-text">Ucitavanje mape…</p>
        )}
        <p className="map-panel-status">
          {local === null ? 'Klikni celiju na mapi.' : `Izabrana celija #${context?.map.landCells[local]}.`}
        </p>
        {error ? <p className="form-message error">{error}</p> : null}
      </div>
      <div className="modal-actions">
        <button type="button" className="button ghost" onClick={onClose} disabled={busy}>Odustani</button>
        <button
          type="button"
          className="button primary"
          disabled={busy || !name.trim() || local === null}
          onClick={submit}
        >
          Osnovaj grad
        </button>
      </div>
    </WarModalShell>
  );
}

export default FoundCityModal;
