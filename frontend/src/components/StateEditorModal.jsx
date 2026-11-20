import { useEffect, useMemo, useState } from 'react';
import { filterGeneratedMemberDrafts } from '../utils/generatedConfederationMembersUi';
import { resolveInitialConversionMembers, resolveInitialMemberBudgets } from '../utils/simulationStatesUi';
import ConfederationGeneratedMembersEditor from './ConfederationGeneratedMembersEditor';
import ConfederationMembersEditor from './ConfederationMembersEditor';
import ConfederationMembersReadonly from './ConfederationMembersReadonly';
import StateDebtSnapshot from './StateDebtSnapshot';
import ConfederationSplitMap from './map/ConfederationSplitMap';
import { memberLayoutKey } from '../utils/mapEngine.js';

function StateEditorModal({
  simulationId = null,
  isOpen,
  mode,
  initialDraft,
  availableMemberStates = [],
  isSaving,
  isDeleting = false,
  debtSummary = null,
  errorMessage,
  onClose,
  onSubmit,
  onDelete
}) {
  const [name, setName] = useState(initialDraft.name ?? '');
  const [type, setType] = useState(initialDraft.type ?? 'standard');
  const [memberBudgets, setMemberBudgets] = useState(() => resolveInitialMemberBudgets(initialDraft));
  const [conversionMembers, setConversionMembers] = useState(() => resolveInitialConversionMembers(initialDraft));
  const [color, setColor] = useState(initialDraft.color ?? '');
  const [splitLayout, setSplitLayout] = useState(null);
  const splitMembers = useMemo(() => filterGeneratedMemberDrafts(conversionMembers).map((entry) => ({
    name: entry.name.trim(),
    territoryKm2: Number(entry.territoryKm2) || 0
  })), [conversionMembers]);
  const serializedMemberBudgets = JSON.stringify(initialDraft.memberBudgets ?? []);
  const serializedConversionMembers = JSON.stringify(initialDraft.conversionMembers ?? []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setName(initialDraft.name ?? '');
    setType(initialDraft.type ?? 'standard');
    setMemberBudgets(resolveInitialMemberBudgets(initialDraft));
    setConversionMembers(resolveInitialConversionMembers(initialDraft));
    setColor(initialDraft.color ?? '');
    setSplitLayout(null);
  }, [initialDraft.name, initialDraft.type, initialDraft.color, isOpen, serializedMemberBudgets, serializedConversionMembers]);

  const isExistingConfederation = useMemo(
    () => mode === 'edit' && initialDraft.type === 'confederation',
    [initialDraft.type, mode]
  );
  const canConvertToConfederation = mode === 'edit' && initialDraft.type === 'standard';
  const usesCreateMembersEditor = mode === 'create' && type === 'confederation';
  const usesConversionEditor = canConvertToConfederation && type === 'confederation';
  const readonlyMembers = useMemo(() => {
    if (!isExistingConfederation) return [];
    return (initialDraft.memberBudgets ?? []).map((entry) => ({
      stateId: entry.stateId,
      name: entry.name
        ?? availableMemberStates.find((state) => Number(state.id) === Number(entry.stateId))?.name
        ?? `Drzava #${entry.stateId}`
    }));
  }, [availableMemberStates, initialDraft.memberBudgets, isExistingConfederation]);

  const submitLabel = mode === 'create' ? 'Kreiraj drzavu' : 'Sacuvaj izmene';
  const modalTitle = mode === 'create' ? 'Kreiraj drzavu' : 'Uredi drzavu';
  const isBusy = isSaving || isDeleting;

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalizedMembers = memberBudgets
      .filter((entry) => entry.stateId !== '')
      .map((entry) => ({
        stateId: Number(entry.stateId),
        contributionPercent: Number(entry.contributionPercent)
      }));
    const normalizedConversionMembers = filterGeneratedMemberDrafts(conversionMembers).map((entry, index) => ({
      name: entry.name.trim(),
      startingBudgetEur: Number(entry.startingBudgetEur),
      territoryKm2: Number(entry.territoryKm2),
      contributionPercent: Number(entry.contributionPercent),
      color: splitLayout?.colors?.[memberLayoutKey(index)] ?? null
    }));

    onSubmit({
      name: name.trim(),
      type,
      color: color || null,
      // Postojeca konfederacija: clanstvo se ne salje (doprinosi / primi / nezavisnost).
      ...(isExistingConfederation
        ? {}
        : { memberBudgets: usesCreateMembersEditor ? normalizedMembers : [] }),
      conversionMembers: usesConversionEditor ? normalizedConversionMembers : [],
      ...(usesConversionEditor && splitLayout ? { conversionMapAnchors: splitLayout.anchors } : {})
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className={`panel-card modal-card ${usesConversionEditor ? 'modal-card-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={modalTitle}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{modalTitle}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isBusy}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <div className="form-grid modal-form-grid">
            <label>
              Naziv drzave
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="npr. Savezna Republika Jug"
                required
              />
            </label>

            {mode === 'create' || canConvertToConfederation ? (
              <label>
                Tip drzave
                <select value={type} onChange={(event) => setType(event.target.value)}>
                  <option value="standard">Obicna drzava</option>
                  <option value="confederation">
                    {canConvertToConfederation ? 'Pretvori u konfederaciju' : 'Konfederacija'}
                  </option>
                </select>
              </label>
            ) : (
              <label>
                Tip drzave
                <input type="text" value={isExistingConfederation ? 'Konfederacija' : 'Obicna drzava'} readOnly />
              </label>
            )}

            <label className="state-color-field">
              Boja na mapi
              <span className="state-color-control">
                <input type="color" value={color || '#6b8f71'} onChange={(event) => setColor(event.target.value)} />
                <span className="muted-text">{color ? color : 'Automatski iz palete'}</span>
              </span>
            </label>
          </div>

          {mode === 'edit' ? <StateDebtSnapshot debtSummary={debtSummary} /> : null}

          {isExistingConfederation ? (
            <ConfederationMembersReadonly members={readonlyMembers} />
          ) : null}

          {usesCreateMembersEditor ? (
            <ConfederationMembersEditor
              memberBudgets={memberBudgets}
              availableMemberStates={availableMemberStates}
              isBusy={isBusy}
              onChange={setMemberBudgets}
            />
          ) : null}

          {usesConversionEditor ? (
            <ConfederationGeneratedMembersEditor
              memberDrafts={conversionMembers}
              title="Podela teritorije na clanice konfederacije"
              description="Unesi clanice nove konfederacije. Cim popunis jednu clanicu, pojavice se sledeci prazan red."
              territoryTarget={initialDraft.territoryKm2 ?? 0}
              onChange={setConversionMembers}
            />
          ) : null}

          {usesConversionEditor && simulationId ? (
            <ConfederationSplitMap
              simulationId={simulationId}
              stateId={initialDraft.id}
              baseColor={color || '#6b8f71'}
              members={splitMembers}
              onLayoutChange={setSplitLayout}
            />
          ) : null}

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className={`form-actions ${mode === 'edit' ? 'state-form-actions' : ''}`}>
            {mode === 'edit' && typeof onDelete === 'function' ? (
              <button type="button" className="button danger" onClick={onDelete} disabled={isBusy}>
                {isDeleting ? 'Brisanje...' : 'Obrisi drzavu'}
              </button>
            ) : null}

            <button type="submit" className="button primary" disabled={isBusy}>
              {isSaving ? 'Cuvanje...' : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default StateEditorModal;
