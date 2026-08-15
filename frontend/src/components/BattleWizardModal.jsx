import { useEffect, useMemo, useState } from 'react';
import BattleWizardBasicsStep from './BattleWizardBasicsStep';
import BattleWizardForcesStep from './BattleWizardForcesStep';
import BattleWizardReviewStep from './BattleWizardReviewStep';
import BattleWizardSteps from './BattleWizardSteps';
import BattleWizardTerritoryStep from './BattleWizardTerritoryStep';
import WarModalShell from './WarModalShell';
import { summarizeSelection } from '../utils/battleForceSelectionUi';
import {
  battleWizardSteps,
  createEmptyBattleDraft,
  resolveConflictStep,
  resolveLeadingCandidates,
  resolveParticipantById,
  resolveSideForcesForParticipant,
  resolveTerritorialStateId,
  validateBattleStep
} from '../utils/battleWizardUi';

function BattleWizardModal({
  war,
  sides,
  forces,
  territoryAvailability,
  confederationMembers,
  isSaving,
  errorMessage,
  conflictCode,
  onClose,
  onSubmit
}) {
  const [draft, setDraft] = useState(createEmptyBattleDraft);
  const [currentStep, setCurrentStep] = useState(1);
  const [stepError, setStepError] = useState('');

  const candidates = useMemo(() => resolveLeadingCandidates(sides), [sides]);
  const availabilityByStateId = useMemo(
    () => new Map(territoryAvailability.map((entry) => [entry.stateId, entry])),
    [territoryAvailability]
  );
  const context = { sides, forces, availabilityByStateId };

  useEffect(() => {
    const conflictStep = resolveConflictStep(conflictCode);

    if (conflictStep) {
      setCurrentStep(conflictStep);
    }
  }, [conflictCode]);

  const updateDraft = (changes) => {
    setDraft((currentDraft) => ({ ...currentDraft, ...changes }));
    setStepError('');
  };

  const attacker = resolveParticipantById(sides, draft.attackerParticipantId);
  const defender = resolveParticipantById(sides, draft.defenderParticipantId);
  const attackerForces = resolveSideForcesForParticipant(sides, forces, draft.attackerParticipantId);
  const defenderForces = resolveSideForcesForParticipant(sides, forces, draft.defenderParticipantId);
  const attackerSummary = summarizeSelection(draft.attackerGroupIds, attackerForces);
  const defenderSummary = summarizeSelection(draft.defenderGroupIds, defenderForces);

  const goToStep = (nextStep) => {
    if (nextStep <= currentStep) {
      setStepError('');
      setCurrentStep(nextStep);
      return;
    }

    const validationError = validateBattleStep(currentStep, draft, context);

    if (validationError) {
      setStepError(validationError);
      return;
    }

    setStepError('');
    setCurrentStep(nextStep);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    for (let step = 1; step <= 3; step += 1) {
      const validationError = validateBattleStep(step, draft, context);

      if (validationError) {
        setStepError(validationError);
        setCurrentStep(step);
        return;
      }
    }

    onSubmit({
      name: draft.name.trim(),
      attackerParticipantId: Number(draft.attackerParticipantId),
      defenderParticipantId: Number(draft.defenderParticipantId),
      attackerTerritorialStateId: resolveTerritorialStateId(sides, draft, 'attacker'),
      defenderTerritorialStateId: resolveTerritorialStateId(sides, draft, 'defender'),
      targetTerritory: Number(draft.targetTerritory),
      backlineTerritory: Number(draft.backlineTerritory),
      attackerGroupIds: draft.attackerGroupIds,
      defenderGroupIds: draft.defenderGroupIds
    });
  };

  return (
    <WarModalShell
      kicker={`Rat: ${war.name}`}
      title="Nova bitka"
      titleId="battle-wizard-title"
      isBusy={isSaving}
      onClose={onClose}
      className="battle-wizard-modal"
    >
      <BattleWizardSteps steps={battleWizardSteps} currentStep={currentStep} onSelect={goToStep} />

      <form className="simulation-form" onSubmit={handleSubmit}>
        {currentStep === 1 ? (
          <BattleWizardBasicsStep
            draft={draft}
            war={war}
            sides={sides}
            candidates={candidates}
            confederationMembers={confederationMembers}
            attacker={attacker}
            onChange={updateDraft}
            isBusy={isSaving}
          />
        ) : null}

        {currentStep === 2 ? (
          <BattleWizardTerritoryStep
            draft={draft}
            onChange={updateDraft}
            attackerAvailability={availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'attacker'))}
            defenderAvailability={availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'defender'))}
            isBusy={isSaving}
          />
        ) : null}

        {currentStep === 3 ? (
          <BattleWizardForcesStep
            attackerForces={attackerForces}
            defenderForces={defenderForces}
            attackerSummary={attackerSummary}
            defenderSummary={defenderSummary}
            draft={draft}
            onChange={updateDraft}
            isBusy={isSaving}
          />
        ) : null}

        {currentStep === 4 ? (
          <BattleWizardReviewStep
            draft={draft}
            war={war}
            attacker={attacker}
            defender={defender}
            attackerTerritorialName={availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'attacker'))?.name}
            defenderTerritorialName={availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'defender'))?.name}
            attackerSummary={attackerSummary}
            defenderSummary={defenderSummary}
          />
        ) : null}

        {stepError ? <p className="form-message error">{stepError}</p> : null}
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions battle-wizard-actions">
          <button
            type="button"
            className="button ghost"
            onClick={() => (currentStep === 1 ? onClose() : goToStep(currentStep - 1))}
            disabled={isSaving}
          >
            {currentStep === 1 ? 'Odustani' : 'Nazad'}
          </button>

          {currentStep < battleWizardSteps.length ? (
            <button type="button" className="button primary" onClick={() => goToStep(currentStep + 1)} disabled={isSaving}>
              Dalje
            </button>
          ) : (
            <button type="submit" className="button primary" disabled={isSaving}>
              {isSaving ? 'Pokretanje...' : 'Pokreni bitku'}
            </button>
          )}
        </div>
      </form>
    </WarModalShell>
  );
}

export default BattleWizardModal;
