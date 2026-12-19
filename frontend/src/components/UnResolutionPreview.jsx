import { useMemo } from 'react';
import UnRuleList from './UnRuleList';
import { describeImfLoan } from './UnResolutionImfLoans';
import { buildResolutionRulesPayload, describeWarMandateDraft, validateResolutionDraft } from '../utils/simulationUnUi';
import { describeUnMeasureDraft } from '../utils/simulationUnMeasureUi';
import { describePeacekeepingDraft } from '../utils/simulationUnPeacekeepingUi';
import { countDraftProvisions, hasProvisions, unResolutionKindOptions } from '../utils/simulationUnResolutionDraftUi';
import { GameButton } from './ui';


function describeSupersededDraft(draft, supersedableResolutions) {
  const targets = supersedableResolutions
    .filter((resolution) => draft.supersedesResolutionIds.includes(String(resolution.id)))
    .map((resolution) => `#${resolution.resolutionNumber} · ${resolution.title}`);
  if (targets.length === 0) return `Izaberi rezolucije koje će biti ${draft.resolutionKind === 'repeal' ? 'ukinute' : 'izmenjene'}.`;
  return `Usvajanjem prestaju da važe: ${targets.join('; ')}.`;
}

// Zivi pregled predloga uz spremnost za glasanje i slanje (REQ-SW-204).
function UnResolutionPreview({ draft, memberStates, mandateWarOptions, imfLoanProposals = [], supersedableResolutions, majorityThreshold, isBusy, onSubmit }) {
  const rules = useMemo(() => buildResolutionRulesPayload(draft, memberStates), [draft, memberStates]);
  const validationError = validateResolutionDraft(draft);
  const kindOption = unResolutionKindOptions.find((option) => option.value === draft.resolutionKind);
  const proposer = memberStates.find((state) => String(state.stateId) === String(draft.proposerStateId));
  const withProvisions = hasProvisions(draft);

  return (
    <aside className="un-preview-panel" aria-label="Pregled predloga">
      <header className="un-preview-head">
        <span className="un-tag">{kindOption?.label}</span>
        <strong>{draft.title.trim() || 'Rezolucija bez naziva'}</strong>
        <small className="ui-muted">Predlagač: {proposer?.stateName ?? 'nije izabran'}</small>
      </header>

      {draft.resolutionKind !== 'new' ? <p className="un-preview-note">{describeSupersededDraft(draft, supersedableResolutions)}</p> : null}

      {withProvisions ? (
        <section className="un-preview-section">
          <h5>Odredbe ({countDraftProvisions(draft)})</h5>
          <UnRuleList rules={rules} emptyText="" />
          {draft.measures.map((measure) => (
            <p key={measure.key} className="un-preview-line">{describeUnMeasureDraft(measure, memberStates, mandateWarOptions)}</p>
          ))}
          {draft.warMandate.enabled ? <p className="un-preview-line">{describeWarMandateDraft(draft.warMandate, mandateWarOptions)}</p> : null}
          {draft.peacekeepingMission?.enabled ? <p className="un-preview-line">{describePeacekeepingDraft(draft.peacekeepingMission)}</p> : null}
          {imfLoanProposals.filter((loan) => draft.imfLoanIds.includes(String(loan.id))).map((loan) => (
            <p key={loan.id} className="un-preview-line">MMF kredit #{loan.id} · {describeImfLoan(loan)}</p>
          ))}
          {countDraftProvisions(draft) === 0 ? <p className="ui-muted">Još nema odredbi.</p> : null}
        </section>
      ) : (
        <p className="ui-muted">Ukidanje nema odredbi.</p>
      )}

      <div className={`un-preview-status ${validationError ? 'is-blocked' : 'is-ready'}`}>
        {validationError || 'Predlog je spreman za glasanje.'}
      </div>
      <p className="ui-muted">Predlagač automatski glasa ZA; za usvajanje je potrebno {majorityThreshold} glasova ZA.</p>
      <GameButton variant="primary" disabled={isBusy || Boolean(validationError)} onClick={onSubmit}>
        Predlozi rezoluciju
      </GameButton>
    </aside>
  );
}

export default UnResolutionPreview;
