import { useMemo, useState } from 'react';
import PeaceConsequencePreview from './PeaceConsequencePreview';
import PeaceParticipantPicker from './PeaceParticipantPicker';
import PeaceScopeOptions from './PeaceScopeOptions';
import WarModalShell from './WarModalShell';

function resolveAffectedBattles(activeBattles, exitingIds, scope) {
  if (scope === 'comprehensive') {
    return activeBattles;
  }

  const exiting = new Set(exitingIds.map(Number));

  return activeBattles.filter(
    (battle) => exiting.has(battle.attackerParticipantId) || exiting.has(battle.defenderParticipantId)
  );
}

function countRemaining(participants, exitingIds) {
  return participants.filter((participant) => participant.status === 'active' && !exitingIds.includes(participant.id))
    .length;
}

function PeaceAgreementModal({ war, sides, activeBattles, isSaving, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState({ name: '', description: '', scope: 'partial' });
  const [signatoryIds, setSignatoryIds] = useState([]);
  const [exitingIds, setExitingIds] = useState([]);
  const [isConfirming, setIsConfirming] = useState(false);

  const activeParticipants = useMemo(
    () => [...sides.A.participants, ...sides.B.participants].filter((participant) => participant.status === 'active'),
    [sides]
  );
  const sideLabels = { A: war.sideAName, B: war.sideBName };
  const effectiveExitingIds = draft.scope === 'comprehensive' ? activeParticipants.map((entry) => entry.id) : exitingIds;
  const affectedBattles = resolveAffectedBattles(activeBattles, effectiveExitingIds, draft.scope);
  const remainingBySide = {
    A: countRemaining(sides.A.participants, effectiveExitingIds),
    B: countRemaining(sides.B.participants, effectiveExitingIds)
  };
  const willEndWar = draft.scope === 'comprehensive' || remainingBySide.A === 0 || remainingBySide.B === 0;
  const canSubmit = draft.name.trim().length > 0 && effectiveExitingIds.length > 0;

  const toggleId = (setter) => (participantId) =>
    setter((currentIds) =>
      currentIds.includes(participantId)
        ? currentIds.filter((entry) => entry !== participantId)
        : [...currentIds, participantId]
    );

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    onSubmit({
      name: draft.name.trim(),
      description: draft.description.trim(),
      scope: draft.scope,
      signatoryParticipantIds: signatoryIds,
      exitingParticipantIds: draft.scope === 'comprehensive' ? [] : exitingIds
    });
  };

  return (
    <WarModalShell
      kicker="Diplomatija"
      title="Mirovni sporazum"
      titleId="peace-agreement-title"
      isBusy={isSaving}
      onClose={onClose}
      className="peace-agreement-modal"
    >
      <form className="simulation-form" onSubmit={handleSubmit}>
        <label>
          Naziv sporazuma
          <input
            type="text"
            value={draft.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            maxLength={120}
            autoFocus
            disabled={isSaving}
            required
          />
        </label>

        <label>
          Opis (opciono)
          <textarea
            value={draft.description}
            onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
            maxLength={1000}
            rows={3}
            disabled={isSaving}
          />
        </label>

        <PeaceScopeOptions
          scope={draft.scope}
          isBusy={isSaving}
          onSelect={(scope) => {
            setDraft((current) => ({ ...current, scope }));
            setIsConfirming(false);
          }}
        />

        <PeaceParticipantPicker
          legend="Potpisnici"
          participants={activeParticipants}
          selectedIds={signatoryIds}
          onToggle={toggleId(setSignatoryIds)}
          isBusy={isSaving}
          sideLabels={sideLabels}
        />

        {draft.scope === 'partial' ? (
          <PeaceParticipantPicker
            legend="Ucesnici koji izlaze iz rata"
            participants={activeParticipants}
            selectedIds={exitingIds}
            onToggle={(participantId) => {
              toggleId(setExitingIds)(participantId);
              setIsConfirming(false);
            }}
            isBusy={isSaving}
            sideLabels={sideLabels}
          />
        ) : null}

        <PeaceConsequencePreview
          war={war}
          exitingCount={effectiveExitingIds.length}
          remainingBySide={remainingBySide}
          affectedBattles={affectedBattles}
          willEndWar={willEndWar}
        />

        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          {isConfirming ? (
            <span className="peace-confirm-question">
              Potvrdi potpisivanje: {effectiveExitingIds.length} ucesnika izlazi, {affectedBattles.length} bitaka se
              zavrsava{willEndWar ? ', rat se zavrsava' : ''}.
            </span>
          ) : null}
          <button type="submit" className={`button ${isConfirming ? 'danger' : 'primary'}`} disabled={isSaving || !canSubmit}>
            {isSaving ? 'Potpisivanje...' : isConfirming ? 'Potvrdi i potpisi' : 'Potpisi sporazum'}
          </button>
          <button
            type="button"
            className="button ghost"
            onClick={isConfirming ? () => setIsConfirming(false) : onClose}
            disabled={isSaving}
          >
            {isConfirming ? 'Nazad' : 'Odustani'}
          </button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default PeaceAgreementModal;
