import { useEffect, useMemo, useState } from 'react';
import { resolveInitialMemberBudgets } from '../utils/simulationStatesUi';
import ConfederationMembersEditor from './ConfederationMembersEditor';
import ConfederationMembersReadonly from './ConfederationMembersReadonly';
import StateDebtSnapshot from './StateDebtSnapshot';
import StateEditorBasicFields from './StateEditorBasicFields';
import { GameButton, GameModal } from './ui';

// Uredjivanje i kreiranje drzave (REQ-SW-592). Pretvaranje u KF je zaseban tok (REQ-SW-690).
function StateEditorModal({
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
  const [color, setColor] = useState(initialDraft.color ?? '');
  const [nationalityId, setNationalityId] = useState(initialDraft.nationalityId ?? '');
  const serializedMemberBudgets = JSON.stringify(initialDraft.memberBudgets ?? []);

  useEffect(() => {
    if (!isOpen) return;
    setName(initialDraft.name ?? '');
    setType(initialDraft.type ?? 'standard');
    setMemberBudgets(resolveInitialMemberBudgets(initialDraft));
    setColor(initialDraft.color ?? '');
    setNationalityId(initialDraft.nationalityId ?? '');
  }, [initialDraft.name, initialDraft.type, initialDraft.color, initialDraft.nationalityId, isOpen, serializedMemberBudgets]);

  const isExistingConfederation = mode === 'edit' && initialDraft.type === 'confederation';
  const canConvertToConfederation = mode === 'edit' && initialDraft.type === 'standard';
  const usesCreateMembersEditor = mode === 'create' && type === 'confederation';
  const readonlyMembers = useMemo(() => {
    if (!isExistingConfederation) return [];
    return (initialDraft.memberBudgets ?? []).map((entry) => ({
      stateId: entry.stateId,
      name: entry.name
        ?? availableMemberStates.find((state) => Number(state.id) === Number(entry.stateId))?.name
        ?? `Država #${entry.stateId}`
    }));
  }, [availableMemberStates, initialDraft.memberBudgets, isExistingConfederation]);

  const submitLabel = mode === 'create' ? 'Kreiraj državu' : 'Sačuvaj izmjene';
  const modalTitle = mode === 'create' ? 'Kreiraj državu' : 'Uredi državu';
  const isBusy = isSaving || isDeleting;

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalizedMembers = memberBudgets
      .filter((entry) => entry.stateId !== '')
      .map((entry) => ({
        stateId: Number(entry.stateId),
        contributionPercent: Number(entry.contributionPercent)
      }));

    onSubmit({
      name: name.trim(),
      type: mode === 'edit' ? initialDraft.type : type,
      color: color || null,
      ...(mode === 'create' ? { nationalityId: nationalityId ? Number(nationalityId) : null } : {}),
      ...(isExistingConfederation
        ? {}
        : { memberBudgets: usesCreateMembersEditor ? normalizedMembers : [] }),
      conversionMembers: []
    });
  };

  return (
    <GameModal isOpen={isOpen} eyebrow="Država" title={modalTitle} onClose={isBusy ? undefined : onClose}
      className="state-editor-modal">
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

        {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}

        <div className={`form-actions ${mode === 'edit' ? 'state-form-actions' : ''}`}>
          {mode === 'edit' && typeof onDelete === 'function' ? (
            <GameButton variant="danger" onClick={onDelete} disabled={isBusy}>
              {isDeleting ? 'Brisanje...' : 'Obriši državu'}
            </GameButton>
          ) : null}

          <GameButton type="submit" variant="primary" disabled={isBusy}>
            {isSaving ? 'Čuvanje...' : submitLabel}
          </GameButton>
        </div>
      </form>
    </GameModal>
  );
}

export default StateEditorModal;
