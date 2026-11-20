import { useMemo, useState } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import useMapBrushStroke from '../../hooks/useMapBrushStroke';
import { transferConfederationTerritory } from '../../api/simulationIndependenceApi';
import { buildPeaceMapContext } from '../../utils/peaceTerritoryUi';
import { applyBrushSelection, buildPeaceOverlayPaths } from '../../utils/peaceTerritorySelectionUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../../utils/peaceMapBrushUi';
import { formatTerritory } from '../../utils/simulationWarsUi';
import PeaceMapToolbar from '../PeaceMapToolbar';
import PeaceTerritoryMap from '../map/PeaceTerritoryMap';
import WarModalShell from '../WarModalShell';

const BRUSH_MODES = [['add', 'Dodaj'], ['remove', 'Ukloni'], ['pan', 'Pomeri mapu']];
const TO_MEMBER = 'to_member';
const FROM_MEMBER = 'from_member';

// Modal: predaja federalne teritorije republici ili oduzimanje republici (REQ-SW-544).
function AssignTerritoryModal({
  simulationId, confederationStateId, members = [], onClose, onDone
}) {
  const mapState = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(mapState.record), [mapState.record]);
  const [memberStateId, setMemberStateId] = useState(members[0] ? String(members[0].id) : '');
  const [direction, setDirection] = useState(TO_MEMBER);
  const [recognize, setRecognize] = useState(true);
  const [mapLocals, setMapLocals] = useState([]);
  const [brush, setBrush] = useState(2);
  const [brushMode, setBrushMode] = useState('add');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const allowedHolderId = direction === TO_MEMBER
    ? Number(confederationStateId)
    : Number(memberStateId);

  const stroke = useMapBrushStroke({
    context,
    radius: brush,
    enabled: Boolean(context) && !busy && brushMode !== 'pan' && Number.isFinite(allowedHolderId),
    value: mapLocals,
    onChange: setMapLocals,
    applyStroke: (base, locals) => applyBrushSelection({
      context,
      holders: context.holders,
      selection: base,
      locals,
      mode: brushMode,
      isAllowed: (local) => Number(context.holders[local]) === allowedHolderId
    })
  });

  const handleDirectionChange = (next) => {
    setDirection(next);
    setMapLocals([]);
    setError('');
  };

  const handleMemberChange = (next) => {
    setMemberStateId(next);
    if (direction === FROM_MEMBER) setMapLocals([]);
    setError('');
  };

  const submit = async () => {
    if (!memberStateId || mapLocals.length === 0 || !context) return;
    setBusy(true);
    try {
      const cellIds = mapLocals.map((local) => Number(context.map.landCells[local]));
      await transferConfederationTerritory(simulationId, confederationStateId, {
        memberStateId: Number(memberStateId),
        direction,
        recognize,
        cellIds
      });
      setError('');
      onDone?.();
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
      title="Raspodjela teritorije"
      titleId="assign-territory-title"
      isBusy={busy}
      onClose={onClose}
      className="assign-territory-modal"
    >
      <div className="modal-body">
        <p className="muted-text">
          Predaj federalne celije republici ili oduzmi celije republici u federalnu kontrolu — bez mirovnog
          sporazuma.
        </p>
        <div className="state-independence-form">
          <label>
            Republika
            <select
              value={memberStateId}
              disabled={busy || members.length === 0}
              onChange={(event) => handleMemberChange(event.target.value)}
            >
              {members.length === 0 ? <option value="">Nema clanica</option> : null}
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          <label>
            Smjer
            <select
              value={direction}
              disabled={busy}
              onChange={(event) => handleDirectionChange(event.target.value)}
            >
              <option value={TO_MEMBER}>Predaj federalnu teritoriju republici</option>
              <option value={FROM_MEMBER}>Oduzmi teritoriju republici (na federaciju)</option>
            </select>
          </label>
          <label className="peace-clause-check">
            <input
              type="checkbox"
              checked={recognize}
              disabled={busy}
              onChange={(event) => setRecognize(event.target.checked)}
            />
            Priznaj zvanicnu granicu gdje je izvor bio zvanicni vlasnik (okupacija ostaje okupacija)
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
              involvedStateIds={[Number(confederationStateId), Number(memberStateId)].filter(Number.isFinite)}
              stateLegendIds={[Number(confederationStateId), Number(memberStateId)].filter(Number.isFinite)}
              legend={['selected']}
              paint={stroke.paint}
              brushPolygons={brushOutlinePolygons(context, stroke.hoverLocals)}
              brushTone={brushMode}
              ariaLabel="Izbor celija za raspodjelu teritorije"
            />
            <p className="map-panel-status">
              {`Izabrano ${mapLocals.length} celija = ${formatTerritory(mapLocals.length * context.map.cellKm2)}. `}
              {direction === TO_MEMBER
                ? 'Dozvoljene su samo federalne celije.'
                : 'Dozvoljene su samo celije izabrane republike.'}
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
          disabled={busy || !memberStateId || mapLocals.length === 0}
          onClick={submit}
        >
          Primijeni
        </button>
      </div>
    </WarModalShell>
  );
}

export default AssignTerritoryModal;
