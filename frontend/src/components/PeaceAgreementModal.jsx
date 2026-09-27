import { useState } from 'react';
import usePeaceAgreementForm from '../hooks/usePeaceAgreementForm';
import PeaceBasicsStep from './PeaceBasicsStep';
import PeaceClauseEditor from './PeaceClauseEditor';
import PeaceConsequencePreview from './PeaceConsequencePreview';
import PeacePartiesStep from './PeacePartiesStep';
import PeaceStepNav, { PEACE_STEPS } from './PeaceStepNav';
import PeaceTerritoryStep from './PeaceTerritoryStep';
import WarModalShell from './WarModalShell';

function resolveStepCompletion(form) {
  const { draft, consequences } = form;
  return {
    basics: draft.name.trim().length > 0 && (!consequences.isCeasefire || consequences.hasValidConsequence),
    parties: consequences.hasBothSideSignatories && consequences.hasValidConsequence,
    territory: form.unassignedCells === 0,
    clauses: consequences.clausesHaveSigningActors,
    review: form.canSubmit
  };
}

// Mirovni sporazum u koracima (REQ-SW-138); teritorija i mapa po REQ-SW-134..136.
function PeaceAgreementModal({ simulationId, war, sides, activeBattles, confederationMembers, isSaving, errorMessage, onClose, onSubmit }) {
  const form = usePeaceAgreementForm({ simulationId, war, sides, activeBattles, confederationMembers });
  const [step, setStep] = useState('basics');
  const [isConfirming, setIsConfirming] = useState(false);
  const resetConfirm = () => setIsConfirming(false);
  const { consequences, clauses, canSubmit } = form;
  const sideLabels = { A: war.sideAName, B: war.sideBName };
  const stateNames = new Map((form.map.record?.states ?? []).map((state) => [Number(state.id), state.name]));
  const nameOf = (stateId) => stateNames.get(Number(stateId)) ?? `#${stateId}`;
  const completion = resolveStepCompletion(form);
  const stepIndex = PEACE_STEPS.findIndex((entry) => entry.key === step);
  const isReview = step === 'review';

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!isReview) {
      setStep(PEACE_STEPS[stepIndex + 1].key);
      return;
    }
    if (!canSubmit) return;
    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }
    onSubmit(form.buildPayload());
  };

  return (
    <WarModalShell kicker="Diplomatija" title="Mirovni sporazum" titleId="peace-agreement-title" isBusy={isSaving} onClose={onClose}
      className="peace-agreement-modal">
      <form className="simulation-form" onSubmit={handleSubmit}>
        <PeaceStepNav activeStep={step} completion={completion} isBusy={isSaving} onSelect={(key) => {
          setStep(key);
          resetConfirm();
        }} />

        {step === 'basics' ? <PeaceBasicsStep form={form} isBusy={isSaving} onChanged={resetConfirm} /> : null}
        {step === 'parties' ? <PeacePartiesStep form={form} sideLabels={sideLabels} isBusy={isSaving} onChanged={resetConfirm} /> : null}
        {step === 'territory' ? <PeaceTerritoryStep form={form} nameOf={nameOf} isBusy={isSaving} /> : null}
        {step === 'clauses' ? (
          <>
            <PeaceClauseEditor
              clauses={clauses}
              participants={form.activeParticipants}
              sides={sides}
              confederationMembers={confederationMembers}
              territoryMap={form.territoryMap}
              isBusy={isSaving}
              onChange={(nextClauses) => {
                form.setClauses(nextClauses);
                resetConfirm();
              }}
            />
            {!consequences.clausesHaveSigningActors ? <p className="form-message error">Svaki akter izvrsive odredbe mora biti potpisnik.</p> : null}
          </>
        ) : null}
        {isReview ? (
          <PeaceConsequencePreview
            war={war}
            exitingCount={consequences.effectiveExitingIds.length}
            remainingBySide={consequences.remainingBySide}
            affectedBattles={consequences.affectedBattles}
            willEndWar={consequences.willEndWar}
            scope={form.draft.scope}
            ceasefireDurationMonths={Number(form.draft.ceasefireDurationMonths)}
            clauseCount={clauses.length}
            restoresTerritory={clauses.some((clause) => clause.type === 'territory_restoration')}
            principle={form.principle}
            zoneCount={form.projection.results.length}
            territoryBalance={form.territoryBalance}
            nameOf={nameOf}
          />
        ) : null}

        {isReview && !canSubmit ? <p className="war-modal-note">Dopuni korake bez oznake ✓ pre potpisivanja.</p> : null}
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          {isConfirming ? (
            <span className="peace-confirm-question">
              Potvrdi potpisivanje: {consequences.isCeasefire
                ? `prekid vatre traje ${form.draft.ceasefireDurationMonths} meseci`
                : `${consequences.effectiveExitingIds.length} ucesnika izlazi, ${consequences.affectedBattles.length} bitaka se zavrsava${consequences.willEndWar ? ', rat se zavrsava' : ''}, zona: ${form.projection.results.length}`}; odredbi: {clauses.length}.
            </span>
          ) : null}
          <button type="submit" className={`button ${isConfirming ? 'danger' : 'primary'}`} disabled={isSaving || (isReview && !canSubmit)}>
            {isSaving ? 'Potpisivanje...' : !isReview ? 'Dalje' : isConfirming ? 'Potvrdi i potpisi' : 'Potpisi sporazum'}
          </button>
          <button
            type="button"
            className="button ghost"
            onClick={isConfirming ? resetConfirm : stepIndex > 0 ? () => setStep(PEACE_STEPS[stepIndex - 1].key) : onClose}
            disabled={isSaving}
          >
            {isConfirming || stepIndex > 0 ? 'Nazad' : 'Odustani'}
          </button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default PeaceAgreementModal;
