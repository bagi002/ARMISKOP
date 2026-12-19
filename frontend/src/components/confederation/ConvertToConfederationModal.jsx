import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { useMemo, useState } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import useNationalityCatalog from '../../hooks/useNationalityCatalog';
import { convertStateToConfederation } from '../../api/simulationIndependenceApi';
import { buildPeaceMapContext } from '../../utils/peaceTerritoryUi';
import {
  countHeldLocals,
  createEmptyRepublicDraft,
  ensureTrailingRepublic,
  toConvertPayload,
  validateConvertDraft
} from '../../utils/convertConfederationUi';
import NationalitySelect from '../NationalitySelect';
import WarModalShell from '../WarModalShell';
import { GameButton, LoadingState } from '../ui';
import ConvertTerritoryPainter from './ConvertTerritoryPainter';

// Pretvaranje obicne drzave u KF: republike + rucna cetka + nacionalnost (REQ-SW-690).
function ConvertToConfederationModal({
  simulationId, stateId, stateName, stateColor, onClose, onConverted
}) {
  const mapState = useSimulationMapRecord(simulationId);
  const catalog = useNationalityCatalog(simulationId);
  const context = useMemo(() => buildPeaceMapContext(mapState.record), [mapState.record]);
  const nationalities = catalog.nationalities.length
    ? catalog.nationalities
    : (mapState.record?.nationalities ?? []);

  const [name, setName] = useState(stateName ? `Konfederacija ${stateName}` : '');
  const [drafts, setDrafts] = useState(() => ensureTrailingRepublic([createEmptyRepublicDraft(0)]));
  const [activeIndex, setActiveIndex] = useState(0);
  const [ethnicPreview, setEthnicPreview] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const heldCount = countHeldLocals(context, stateId);
  const rows = ensureTrailingRepublic(drafts);

  const updateDrafts = (next) => {
    const normalized = ensureTrailingRepublic(next);
    setDrafts(normalized);
    if (activeIndex >= normalized.length - 1) setActiveIndex(Math.max(0, normalized.length - 2));
  };

  const changeRow = (index, field, value) => {
    updateDrafts(rows.map((row, rowIndex) => (
      rowIndex === index ? { ...row, [field]: value } : row
    )));
  };

  const removeRow = (index) => {
    if (rows.length <= 1) return;
    const next = rows.filter((_row, rowIndex) => rowIndex !== index);
    updateDrafts(next.length ? next : [createEmptyRepublicDraft(0)]);
    setActiveIndex((current) => Math.min(current, Math.max(0, next.length - 2)));
  };

  const submit = async () => {
    const validation = validateConvertDraft({ name, drafts: rows, heldCount });
    if (validation) {
      setError(validation);
      return;
    }
    if (!context) return;
    setBusy(true);
    setError('');
    try {
      const simulation = await convertStateToConfederation(
        simulationId,
        stateId,
        toConvertPayload({ name, drafts: rows, context })
      );
      onConverted?.(simulation);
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
      title="Pretvori u konfederaciju"
      isBusy={busy}
      onClose={busy ? undefined : onClose}
      className="convert-confederation-modal"
    >
      <div className="modal-body">
        <p className="muted-text">
          Holding zadržava budžet i vojske. Ručno podijeli teritoriju na republike i odredi titularnu nacionalnost svake.
          Vlada države to ne radi sama — samo igrač (ili GM).
        </p>

        <div className="state-independence-form">
          <label>
            Naziv konfederacije
            <input value={name} disabled={busy} onChange={(event) => setName(event.target.value)} />
          </label>
        </div>

        <div className="convert-republic-list">
          <h3>Republike</h3>
          {rows.map((row, index) => {
            const isTrailer = index === rows.length - 1
              && !row.name.trim()
              && !row.nationalityId
              && row.locals.length === 0;
            return (
              <div
                key={row.key}
                className={`convert-republic-row${activeIndex === index ? ' is-active' : ''}${isTrailer ? ' is-trailer' : ''}`}
              >
                <button type="button" className="convert-republic-select" disabled={busy || isTrailer}
                  onClick={() => setActiveIndex(index)}>
                  {activeIndex === index ? 'Aktivna za cetku' : 'Izaberi za cetku'}
                </button>
                <label>
                  Naziv
                  <input value={row.name} disabled={busy} onChange={(event) => changeRow(index, 'name', event.target.value)} />
                </label>
                <NationalitySelect
                  nationalities={nationalities}
                  value={row.nationalityId}
                  disabled={busy}
                  onChange={(value) => changeRow(index, 'nationalityId', value)}
                />
                <label>
                  Doprinos ({CONTRIBUTION_BASIS_LABEL})
                  <input type="number" min="0" max="100" value={row.contributionPercent} disabled={busy}
                    onChange={(event) => changeRow(index, 'contributionPercent', event.target.value)} />
                </label>
                <span className="muted-text">{row.locals.length} celija</span>
                {!isTrailer ? (
                  <GameButton variant="ghost" disabled={busy} onClick={() => removeRow(index)}>Ukloni</GameButton>
                ) : null}
              </div>
            );
          })}
        </div>

        {mapState.status === 'loading' ? <LoadingState message="Učitavanje mape…" /> : null}
        {mapState.status === 'none' ? <p className="form-message error">Simulacija nema mapu.</p> : null}
        {mapState.status === 'error' ? <p className="form-message error">{mapState.error}</p> : null}
        {mapState.status === 'ready' && context && mapState.record ? (
          <ConvertTerritoryPainter
            record={mapState.record}
            context={context}
            stateId={Number(stateId)}
            baseColor={stateColor}
            drafts={rows}
            activeIndex={Math.min(activeIndex, Math.max(0, rows.length - 1))}
            ethnicPreview={ethnicPreview}
            onEthnicPreview={setEthnicPreview}
            onDraftsChange={updateDrafts}
          />
        ) : null}

        {catalog.error ? <p className="form-message error">{catalog.error}</p> : null}
        {error ? <p className="form-message error">{error}</p> : null}
      </div>
      <div className="modal-actions">
        <GameButton variant="ghost" onClick={onClose} disabled={busy}>Odustani</GameButton>
        <GameButton variant="primary" disabled={busy || heldCount === 0} onClick={submit}>
          {busy ? 'Pretvaranje...' : 'Pretvori u konfederaciju'}
        </GameButton>
      </div>
    </WarModalShell>
  );
}

export default ConvertToConfederationModal;
