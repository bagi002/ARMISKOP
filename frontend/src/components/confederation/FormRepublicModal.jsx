import { useMemo, useState } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import useMapBrushStroke from '../../hooks/useMapBrushStroke';
import { formConfederationRepublic } from '../../api/simulationIndependenceApi';
import { buildPeaceMapContext } from '../../utils/peaceTerritoryUi';
import { applyBrushSelection, buildPeaceOverlayPaths } from '../../utils/peaceTerritorySelectionUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../../utils/peaceMapBrushUi';
import { formatTerritory } from '../../utils/simulationWarsUi';
import PeaceMapToolbar from '../PeaceMapToolbar';
import PeaceTerritoryMap from '../map/PeaceTerritoryMap';
import WarModalShell from '../WarModalShell';

const BRUSH_MODES = [['add', 'Dodaj'], ['remove', 'Ukloni'], ['pan', 'Pomeri mapu']];

// Modal formiranja nove republike: cetkom se biraju federalne celije i celije clanica (REQ-SW-528).
function FormRepublicModal({ simulationId, confederationStateId, memberStateIds = [], onClose, onCreated }) {
  const mapState = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(mapState.record), [mapState.record]);
  const allowedHolders = useMemo(
    () => new Set([Number(confederationStateId), ...memberStateIds.map(Number)]),
    [confederationStateId, memberStateIds]
  );

  const [name, setName] = useState('');
  const [contribution, setContribution] = useState(10);
  const [recognize, setRecognize] = useState(true);
  const [mapLocals, setMapLocals] = useState([]);
  const [brush, setBrush] = useState(2);
  const [brushMode, setBrushMode] = useState('add');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const stroke = useMapBrushStroke({
    context,
    radius: brush,
    enabled: Boolean(context) && !busy && brushMode !== 'pan',
    value: mapLocals,
    onChange: setMapLocals,
    applyStroke: (base, locals) => applyBrushSelection({
      context,
      holders: context.holders,
      selection: base,
      locals,
      mode: brushMode,
      isAllowed: (local) => allowedHolders.has(Number(context.holders[local]))
    })
  });

  const submit = async () => {
    if (!name.trim() || mapLocals.length === 0 || !context) return;
    setBusy(true);
    try {
      const cellIds = mapLocals.map((local) => Number(context.map.landCells[local]));
      const result = await formConfederationRepublic(simulationId, confederationStateId, {
        name: name.trim(),
        contributionPercent: Number(contribution),
        recognize,
        cellIds
      });
      setError('');
      onCreated?.(result);
      onClose?.();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WarModalShell
      kicker="Konfederacija"
      title="Nova republika"
      titleId="form-republic-title"
      isBusy={busy}
      onClose={onClose}
      className="form-republic-modal"
    >
      <div className="modal-body">
        <p className="muted-text">
          Oznaci celije konfederacije ili clanica. Stanovnistvo zadrzava nacionalnost; novorodjeni ulaze u narod nove republike.
        </p>
        <div className="state-independence-form">
          <label>
            Naziv
            <input value={name} disabled={busy} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Doprinos (%)
            <input type="number" min="0" max="100" value={contribution} disabled={busy}
              onChange={(event) => setContribution(Number(event.target.value))} />
          </label>
          <label className="peace-clause-check">
            <input type="checkbox" checked={recognize} disabled={busy} onChange={(event) => setRecognize(event.target.checked)} />
            Priznaj teritoriju (zvanicna granica; iskljuci samo ako namjerno ostaje okupacija)
          </label>
        </div>

        {mapState.status === 'loading' ? <p className="muted-text">Ucitavanje mape...</p> : null}
        {mapState.status === 'none' ? <p className="form-message error">Simulacija nema mapu.</p> : null}
        {mapState.status === 'error' ? <p className="form-message error">{mapState.error}</p> : null}
        {mapState.status === 'ready' && context ? (
          <div className="peace-transfer-picker">
            <PeaceMapToolbar
              groups={[
                { label: 'Cetka', options: BRUSH_MODES, value: brushMode, onChange: setBrushMode, disabled: busy },
                { label: 'Velicina', options: BRUSH_OPTIONS, value: brush, onChange: setBrush, disabled: busy || brushMode === 'pan' }
              ]}
              canUndo={stroke.canUndo && !busy}
              onUndo={stroke.undo}
            >
              <button type="button" className="button ghost" onClick={() => stroke.recordChange([])} disabled={busy || mapLocals.length === 0}>
                Ocisti izbor
              </button>
            </PeaceMapToolbar>
            <PeaceTerritoryMap
              record={mapState.record}
              holders={context.holders}
              officials={context.officials}
              overlay={buildPeaceOverlayPaths(context, { selection: mapLocals })}
              legend={['selected']}
              paint={stroke.paint}
              brushPolygons={brushOutlinePolygons(context, stroke.hoverLocals)}
              brushTone={brushMode}
              ariaLabel="Izbor teritorije nove republike"
            />
            <p className="map-panel-status">
              {`Izabrano ${mapLocals.length} celija = ${formatTerritory(mapLocals.length * context.map.cellKm2)}. `}
              Dozvoljene su celije konfederacije i njenih clanica.
            </p>
          </div>
        ) : null}
        {error ? <p className="form-message error">{error}</p> : null}
      </div>
      <div className="modal-actions">
        <button type="button" className="button ghost" onClick={onClose} disabled={busy}>Odustani</button>
        <button
          type="button"
          className="button primary"
          disabled={busy || !name.trim() || mapLocals.length === 0}
          onClick={submit}
        >
          Formiraj republiku
        </button>
      </div>
    </WarModalShell>
  );
}

export default FormRepublicModal;
