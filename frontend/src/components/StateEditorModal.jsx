import { useEffect, useMemo, useState } from 'react';
import { filterGeneratedMemberDrafts } from '../utils/generatedConfederationMembersUi';
import { resolveInitialConversionMembers, resolveInitialMemberBudgets } from '../utils/simulationStatesUi';
import ConfederationGeneratedMembersEditor from './ConfederationGeneratedMembersEditor';
import ConfederationMembersEditor from './ConfederationMembersEditor';
import ConfederationMembersReadonly from './ConfederationMembersReadonly';
import StateDebtSnapshot from './StateDebtSnapshot';
import ConfederationSplitMap from './map/ConfederationSplitMap';
import { memberLayoutKey } from '../utils/mapEngine.js';
import StateEditorBasicFields from './StateEditorBasicFields';
import { GameButton, GameModal } from './ui';

// Uredjivanje i kreiranje drzave (REQ-SW-592: GameModal, dugmad igre; osnovna polja u StateEditorBasicFields).
function StateEditorModal({
  simulationId = null,
  isOpen,
  mode,
  initialDraft,
  availableMemberStates = [],
  nationalities = [],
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
  const [nationalityId, setNationalityId] = useState(initialDraft.nationalityId ?? '');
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
    setNationalityId(initialDraft.nationalityId ?? '');
    setSplitLayout(null);
  }, [initialDraft.name, initialDraft.type, initialDraft.color, initialDraft.nationalityId, isOpen, serializedMemberBudgets, serializedConversionMembers]);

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
      nationalityId: entry.nationalityId ? Number(entry.nationalityId) : null,
      color: splitLayout?.colors?.[memberLayoutKey(index)] ?? null
    }));

    onSubmit({
      name: name.trim(),
      type,
      color: color || null,
      ...(mode === 'create' ? { nationalityId: nationalityId ? Number(nationalityId) : null } : {}),
      // Postojeca konfederacija: clanstvo se ne salje (doprinosi / primi / nezavisnost).
      ...(isExistingConfederation
        ? {}
        : { memberBudgets: usesCreateMembersEditor ? normalizedMembers : [] }),
      conversionMembers: usesConversionEditor ? normalizedConversionMembers : [],
      ...(usesConversionEditor && splitLayout ? { conversionMapAnchors: splitLayout.anchors } : {})
    });
  };

  return (
    <GameModal isOpen={isOpen} eyebrow="Drzava" title={modalTitle} onClose={isBusy ? undefined : onClose}
      size={usesConversionEditor ? 'wide' : undefined} className={`state-editor-modal${usesConversionEditor ? ' is-wide' : ''}`}>
      <form className="simulation-form" onSubmit={handleSubmit}>
        <StateEditorBasicFields
          mode={mode} name={name} onNameChange={setName} type={type} onTypeChange={setType} color={color} onColorChange={setColor}
          canConvertToConfederation={canConvertToConfederation} isExistingConfederation={isExistingConfederation}
          nationalities={nationalities} nationalityId={nationalityId} onNationalityChange={setNationalityId}
        />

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
            nationalities={nationalities}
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

        {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}

        <div className={`form-actions ${mode === 'edit' ? 'state-form-actions' : ''}`}>
          {mode === 'edit' && typeof onDelete === 'function' ? (
            <GameButton variant="danger" onClick={onDelete} disabled={isBusy}>
              {isDeleting ? 'Brisanje...' : 'Obrisi drzavu'}
            </GameButton>
          ) : null}

          <GameButton type="submit" variant="primary" disabled={isBusy}>
            {isSaving ? 'Cuvanje...' : submitLabel}
          </GameButton>
        </div>
      </form>
    </GameModal>
  );
}

export default StateEditorModal;
