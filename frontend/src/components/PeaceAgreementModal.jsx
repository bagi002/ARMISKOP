import { useMemo, useState } from 'react';
import PeaceConsequencePreview from './PeaceConsequencePreview';
import PeaceClauseEditor from './PeaceClauseEditor';
import PeaceParticipantPicker from './PeaceParticipantPicker';
import PeaceScopeOptions from './PeaceScopeOptions';
import WarModalShell from './WarModalShell';
import { resolvePeaceAgreementConsequences } from '../utils/peaceAgreementUi';

function PeaceAgreementModal({ war, sides, activeBattles, confederationMembers, isSaving, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState({ name: '', description: '', scope: 'partial', ceasefireDurationMonths: 6 });
  const [signatoryIds, setSignatoryIds] = useState([]);
  const [exitingIds, setExitingIds] = useState([]);
  const [clauses, setClauses] = useState([]);
  const [isConfirming, setIsConfirming] = useState(false);

  const activeParticipants = useMemo(
    () => [...sides.A.participants, ...sides.B.participants].filter((participant) => participant.status === 'active'),
    [sides]
  );
  const sideLabels = { A: war.sideAName, B: war.sideBName };
  const { isCeasefire, effectiveExitingIds, affectedBattles, remainingBySide, hasBothSideSignatories,
    clausesHaveSigningActors, willEndWar, hasValidConsequence } = resolvePeaceAgreementConsequences({
    draft, activeParticipants, sides, activeBattles, signatoryIds, exitingIds, clauses
  });
  const canSubmit = draft.name.trim().length > 0 && hasBothSideSignatories && clausesHaveSigningActors && hasValidConsequence;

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
      exitingParticipantIds: draft.scope === 'partial' ? exitingIds : [],
      ceasefireDurationMonths: isCeasefire ? Number(draft.ceasefireDurationMonths) : null,
      clauses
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

        {isCeasefire ? (
          <label className="peace-ceasefire-duration">
            Trajanje prekida vatre (meseci)
            <input
              type="number"
              min="3"
              max="120"
              step="3"
              value={draft.ceasefireDurationMonths}
              onChange={(event) => {
                setDraft((current) => ({ ...current, ceasefireDurationMonths: event.target.value }));
                setIsConfirming(false);
              }}
              disabled={isSaving}
            />
          </label>
        ) : null}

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

        <PeaceClauseEditor
          clauses={clauses}
          participants={activeParticipants}
          sides={sides}
          confederationMembers={confederationMembers}
          isBusy={isSaving}
          onChange={(nextClauses) => {
            setClauses(nextClauses);
            setIsConfirming(false);
          }}
        />

        {!hasBothSideSignatories ? <p className="war-modal-note">Izaberi najmanje jednog potpisnika sa obe strane.</p> : null}
        {!clausesHaveSigningActors ? <p className="form-message error">Svaki akter izvrsive odredbe mora biti potpisnik.</p> : null}

        <PeaceConsequencePreview
          war={war}
          exitingCount={effectiveExitingIds.length}
          remainingBySide={remainingBySide}
          affectedBattles={affectedBattles}
          willEndWar={willEndWar}
          scope={draft.scope}
          ceasefireDurationMonths={Number(draft.ceasefireDurationMonths)}
          clauseCount={clauses.length}
          restoresTerritory={clauses.some((clause) => clause.type === 'territory_restoration')}
        />

        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          {isConfirming ? (
            <span className="peace-confirm-question">
              Potvrdi potpisivanje: {isCeasefire
                ? `prekid vatre traje ${draft.ceasefireDurationMonths} meseci`
                : `${effectiveExitingIds.length} ucesnika izlazi, ${affectedBattles.length} bitaka se zavrsava${willEndWar ? ', rat se zavrsava' : ''}`}; odredbi: {clauses.length}.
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
