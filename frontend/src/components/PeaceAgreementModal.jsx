import { SECESSION_OUTCOMES } from '../../../shared/confederation/index.js';
import { useState } from 'react';
import usePeaceAgreementForm from '../hooks/usePeaceAgreementForm';
import PeaceBasicsStep from './PeaceBasicsStep';
import PeaceClauseEditor from './PeaceClauseEditor';
import PeaceConsequencePreview from './PeaceConsequencePreview';
import PeacePartiesStep from './PeacePartiesStep';
import PeaceStepNav, { PEACE_STEPS } from './PeaceStepNav';
import PeaceTerritoryStep from './PeaceTerritoryStep';
import WarModalShell from './WarModalShell';
import { GameButton } from './ui';
import { formatPeaceStepLabel, resolvePeaceEscape } from '../utils/peaceWizardUi';

function resolveStepCompletion(form) {
  const { draft, consequences } = form;
  return {
    basics: draft.name.trim().length > 0 && form.hasPoliticalOutcome && (!consequences.isCeasefire || consequences.hasValidConsequence),
    parties: consequences.hasBothSideSignatories && consequences.hasValidConsequence,
    territory: form.unassignedCells === 0,
    clauses: consequences.clausesHaveSigningActors,
    review: form.canSubmit
  };
}

// Natpisi po namjeni (REQ-SW-609): GM potpisuje, igrac salje ponudu ili kontra-ponudu u pregovoru.
const PURPOSE_TEXT = Object.freeze({
  sign: { title: 'Mirovni sporazum', submit: 'Potpiši sporazum', confirm: 'Potvrdi i potpiši', busy: 'Potpisivanje...', question: 'Potvrdi potpisivanje' },
  propose: { title: 'Ponuda mira', submit: 'Pošalji ponudu', confirm: 'Potvrdi i pošalji', busy: 'Slanje...', question: 'Potvrdi ponudu' },
  counter: { title: 'Kontra-ponuda mira', submit: 'Pošalji kontra-ponudu', confirm: 'Potvrdi kontra-ponudu', busy: 'Slanje...', question: 'Potvrdi kontra-ponudu' }
});

// Mirovni sporazum u koracima (REQ-SW-138); teritorija i mapa po REQ-SW-134..136.
function PeaceAgreementModal({
  simulationId, war, sides, activeBattles, confederationMembers, isSaving, errorMessage, onClose, onSubmit, purpose = 'sign', initialBody = null
}) {
  const text = PURPOSE_TEXT[purpose] ?? PURPOSE_TEXT.sign;
  const form = usePeaceAgreementForm({ simulationId, war, sides, activeBattles, confederationMembers, initialBody });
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

  const goBack = () => {
    resetConfirm();
    setStep(PEACE_STEPS[Math.max(0, stepIndex - 1)].key);
  };
  // Esc / ESC dugme: korak nazad kao u carobnjaku nove igre; zatvaranje tek sa prvog koraka.
  const handleEscape = () => {
    const action = resolvePeaceEscape({ isConfirming, stepIndex });
    if (action === 'cancel-confirm') resetConfirm();
    else if (action === 'back') goBack();
    else onClose();
  };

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
    <WarModalShell kicker={`Diplomatija · ${formatPeaceStepLabel(stepIndex)}`} title={text.title} isBusy={isSaving} onClose={handleEscape}
      className="peace-agreement-modal">
      <form className="war-kit-form" onSubmit={handleSubmit}>
        <PeaceStepNav activeStep={step} completion={completion} isBusy={isSaving} onSelect={(key) => {
          setStep(key);
          resetConfirm();
        }} />

        {step === 'basics' ? <PeaceBasicsStep form={form} isBusy={isSaving} onChanged={resetConfirm} /> : null}
        {step === 'parties' ? <PeacePartiesStep form={form} sideLabels={sideLabels} isBusy={isSaving} onChanged={resetConfirm} /> : null}
        {step === 'territory' ? <PeaceTerritoryStep form={form} nameOf={nameOf} isBusy={isSaving} /> : null}
        {step === 'clauses' && form.crisis && consequences.isCeasefire ? <p>Primirje uređuje trajanje prekida vatre.</p> : null}
        {step === 'clauses' && (!form.crisis || !consequences.isCeasefire) ? (
          <>
            <PeaceClauseEditor
              simulationId={simulationId}
              clauses={clauses}
              secession={Boolean(form.crisis)}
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
            {!consequences.clausesHaveSigningActors ? <p className="so-note is-error" role="alert">Svaki akter izvršive odredbe mora biti potpisnik.</p> : null}
          </>
        ) : null}
        {isReview && form.crisis && !consequences.isCeasefire ? <p>{SECESSION_OUTCOMES[form.draft.secessionOutcome]}</p> : null}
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

        {isReview && !canSubmit ? <p className="so-note">Dopuni korake bez oznake ✓ prije slanja.</p> : null}
        {errorMessage ? <p className="so-note is-error" role="alert">{errorMessage}</p> : null}

        <div className="ui-modal-actions">
          {isConfirming ? (
            <span className="peace-confirm-question">
              {text.question}: {consequences.isCeasefire
                ? `prekid vatre traje ${form.draft.ceasefireDurationMonths} mjeseci`
                : `${consequences.effectiveExitingIds.length} učesnika izlazi, ${consequences.affectedBattles.length} bitaka se završava${consequences.willEndWar ? ', rat se završava' : ''}, zona: ${form.projection.results.length}`}; odredbi: {clauses.length}.
            </span>
          ) : null}
          <GameButton type="submit" variant={isConfirming ? 'danger' : 'primary'} disabled={isSaving || (isReview && !canSubmit)} shortcut="Enter">
            {isSaving ? text.busy : !isReview ? 'Dalje' : isConfirming ? text.confirm : text.submit}
          </GameButton>
          <GameButton variant="ghost" onClick={handleEscape} disabled={isSaving} shortcut="Esc">
            {isConfirming || stepIndex > 0 ? 'Nazad' : 'Odustani'}
          </GameButton>
        </div>
      </form>
    </WarModalShell>
  );
}

export default PeaceAgreementModal;
