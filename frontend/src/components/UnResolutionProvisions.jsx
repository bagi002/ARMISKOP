import UnClauseEditor from './UnClauseEditor';
import UnMeasureFields from './UnMeasureFields';
import UnProvisionCard from './UnProvisionCard';
import UnResolutionImfLoans from './UnResolutionImfLoans';
import UnProvisionPalette from './UnProvisionPalette';
import UnRuleTargetPicker from './UnRuleTargetPicker';
import UnPeacekeepingFields from './UnPeacekeepingFields';
import UnWarMandateFields from './UnWarMandateFields';
import { setClauseValue, unClauseGroups, unRuleTypeCatalog } from '../utils/simulationUnUi';
import { resolveMeasureOption } from '../utils/simulationUnMeasureUi';
import { removeRuleProvision } from '../utils/simulationUnProvisionCatalogUi';
import {
  countDraftProvisions,
  removeResolutionMeasure,
  resolveRuleTarget,
  setPeacekeepingDraft,
  setRuleTarget,
  setWarMandateDraft,
  updateResolutionMeasure
} from '../utils/simulationUnResolutionDraftUi';

const ruleKindBadges = { restriction: 'Važi odmah', limit: 'Obaveza', sanction: 'Sankcija' };
const sanctionHint = 'Aktivira se dok članica krši bilo koju obavezu iz ove rezolucije koja se na nju odnosi.';

// Odredbe jedne rezolucije (REQ-SW-203, REQ-SW-204): paleta za dodavanje i kartice dodatih odredbi.
function UnResolutionProvisions({ draft, memberStates, mandateWarOptions, imfLoanProposals = [], onDraftChange }) {
  const ruleCards = unClauseGroups.flatMap((clauseGroup) =>
    draft.clauses[clauseGroup.kind].enabled.map((ruleType) => ({ kind: clauseGroup.kind, ruleType }))
  );

  return (
    <div className="un-provisions">
      <UnProvisionPalette draft={draft} mandateWarOptions={mandateWarOptions} onDraftChange={onDraftChange} />
      <UnResolutionImfLoans draft={draft} proposals={imfLoanProposals} onDraftChange={onDraftChange} />

      {countDraftProvisions(draft) === 0 ? (
        <div className="un-empty-state">
          <strong>Rezolucija još nema odredbi</strong>
          <p className="ui-muted">Izaberi iz palete iznad; odredbe se slobodno kombinuju, npr. UN taksa + ekonomska pomoć + zabrana ulaska u rat.</p>
        </div>
      ) : null}

      <div className="un-provision-list">
        {ruleCards.map(({ kind, ruleType }) => (
          <UnProvisionCard
            key={`${kind}:${ruleType}`}
            tone={kind}
            badge={ruleKindBadges[kind]}
            title={unRuleTypeCatalog[ruleType].label}
            hint={kind === 'sanction' ? sanctionHint : unRuleTypeCatalog[ruleType].hint}
            onRemove={() => onDraftChange(removeRuleProvision(draft, kind, ruleType))}
          >
            <UnClauseEditor
              ruleType={ruleType}
              value={draft.clauses[kind].values[ruleType]}
              onChange={(value) => onDraftChange(setClauseValue(draft, kind, ruleType, value))}
            />
            {kind !== 'sanction' ? (
              <UnRuleTargetPicker
                target={resolveRuleTarget(draft, kind, ruleType)}
                memberStates={memberStates}
                onChange={(patch) => onDraftChange(setRuleTarget(draft, kind, ruleType, patch))}
              />
            ) : null}
          </UnProvisionCard>
        ))}

        {draft.measures.map((measure) => (
          <UnProvisionCard
            key={measure.key}
            tone="measure"
            badge="Mjera"
            title={resolveMeasureOption(measure.measureType)?.label}
            hint={resolveMeasureOption(measure.measureType)?.effect}
            onRemove={() => onDraftChange(removeResolutionMeasure(draft, measure.key))}
          >
            <UnMeasureFields
              measure={measure}
              memberStates={memberStates}
              warOptions={mandateWarOptions}
              onChange={(patch) => onDraftChange(updateResolutionMeasure(draft, measure.key, patch))}
            />
          </UnProvisionCard>
        ))}

        {draft.warMandate.enabled ? (
          <UnProvisionCard
            tone="mandate"
            badge="Mandat"
            title="Mandat UN vojske u ratu"
            hint="UN vojske podržavaju izabranu stranu; tip misije ograničava napad (podrazumijevano samo odbrana; napad traži tešku povredu protivnika)."
            onRemove={() => onDraftChange(setWarMandateDraft(draft, { enabled: false, warId: '', side: '', missionMode: 'defend_only' }))}
          >
            <UnWarMandateFields
              mandate={draft.warMandate}
              mandateWarOptions={mandateWarOptions}
              onChange={(patch) => onDraftChange(setWarMandateDraft(draft, patch))}
            />
          </UnProvisionCard>
        ) : null}

        {draft.peacekeepingMission?.enabled ? (
          <UnProvisionCard
            tone="mandate"
            badge="Misija"
            title="Mirovna misija"
            hint="Članice šalju bataljon pod UN komandu na ograničen period."
            onRemove={() => onDraftChange(setPeacekeepingDraft(draft, { enabled: false, durationTurns: 12, warId: '' }))}
          >
            <UnPeacekeepingFields
              mission={draft.peacekeepingMission}
              warOptions={mandateWarOptions}
              onChange={(patch) => onDraftChange(setPeacekeepingDraft(draft, patch))}
            />
          </UnProvisionCard>
        ) : null}
      </div>
    </div>
  );
}

export default UnResolutionProvisions;
