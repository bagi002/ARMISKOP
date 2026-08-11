import { useMemo, useState } from 'react';
import UnClauseGroup from './UnClauseGroup';
import UnResolutionBasics from './UnResolutionBasics';
import UnRuleList from './UnRuleList';
import {
  buildResolutionRulesPayload,
  createDefaultResolutionDraft,
  setClauseValue,
  toggleClauseType,
  unClauseGroups
} from '../utils/simulationUnUi';

function UnResolutionComposer({ memberStates, resolutions, majorityThreshold, isBusy, onCreateResolution }) {
  const [draft, setDraft] = useState(createDefaultResolutionDraft());
  const previewRules = useMemo(() => buildResolutionRulesPayload(draft), [draft]);
  const pendingTransitionTargetIds = useMemo(
    () =>
      new Set(
        resolutions
          .filter(
            (resolution) =>
              ['replacement', 'repeal'].includes(resolution.resolutionType) && resolution.status === 'pending'
          )
          .map((resolution) => Number(resolution.repealsResolutionId ?? resolution.replacesResolutionId))
      ),
    [resolutions]
  );
  const supersedableResolutions = useMemo(
    () => resolutions.filter(
      (resolution) => resolution.isEnforced && !pendingTransitionTargetIds.has(Number(resolution.id))
    ),
    [pendingTransitionTargetIds, resolutions]
  );
  const selectedTransitionTarget = supersedableResolutions.find(
    (resolution) => Number(resolution.id) === Number(
      draft.resolutionType === 'replacement' ? draft.replacesResolutionId : draft.repealsResolutionId
    )
  );
  const isReplacement = draft.resolutionType === 'replacement';
  const isRepeal = draft.resolutionType === 'repeal';
  const hasLimits = draft.clauses.limit.enabled.length > 0;

  const handleSubmit = async () => {
    const isSuccess = await onCreateResolution(draft);

    if (isSuccess) {
      setDraft(createDefaultResolutionDraft());
    }
  };

  if (memberStates.length === 0) {
    return (
      <section className="un-block">
        <header className="un-block-head">
          <h3>Predlog rezolucije</h3>
          <p className="muted-text">Rezoluciju moze predloziti samo aktivna clanica UN.</p>
        </header>
      </section>
    );
  }

  return (
    <section className="un-block un-composer">
      <header className="un-block-head">
        <h3>Predlog rezolucije</h3>
        <p className="muted-text">
          Predlog moze uvesti nove trajne mere, u celosti zameniti postojecu rezoluciju ili je jednokratno ukinuti.
          Predlagac automatski glasa ZA, a potrebno je {majorityThreshold} glasova ZA.
        </p>
      </header>

      <UnResolutionBasics
        draft={draft}
        memberStates={memberStates}
        supersedableResolutions={supersedableResolutions}
        onDraftChange={setDraft}
      />

      {!isRepeal ? (
        <div className="un-clause-board">
          {unClauseGroups.map((clauseGroup) => (
            <UnClauseGroup
              key={clauseGroup.kind}
              clauseGroup={clauseGroup}
              clauseState={draft.clauses[clauseGroup.kind]}
              isDisabled={clauseGroup.kind === 'sanction' && !hasLimits}
              disabledHint="Prvo dodaj bar jednu obavezu clanice da bi sankcije imale sta da prate."
              onToggleType={(ruleType) =>
                setDraft((previous) => toggleClauseType(previous, clauseGroup.kind, ruleType))
              }
              onValueChange={(ruleType, value) =>
                setDraft((previous) => setClauseValue(previous, clauseGroup.kind, ruleType, value))
              }
            />
          ))}
        </div>
      ) : null}

      <section className="un-preview">
        <h4 className="un-subhead">Sadrzaj rezolucije</h4>
        {isReplacement || isRepeal ? (
          <p className="muted-text">
            {selectedTransitionTarget
              ? isReplacement
                ? `Usvajanjem nova rezolucija postaje "Na snazi", a rezolucija #${selectedTransitionTarget.resolutionNumber} · ${selectedTransitionTarget.title} prestaje da vazi.`
                : `Usvajanjem se ukida rezolucija #${selectedTransitionTarget.resolutionNumber} · ${selectedTransitionTarget.title}. Ova odluka nema trajne mere i dobija status "Usvojena".`
              : `Izaberi rezoluciju na snazi koja ce biti ${isReplacement ? 'zamenjena' : 'ukinuta'} ako predlog bude usvojen.`}
          </p>
        ) : null}
        {!isRepeal ? (
          <UnRuleList rules={previewRules} emptyText="Dodaj bar jednu meru da bi rezolucija imala trajno dejstvo." />
        ) : null}
      </section>

      <div className="form-actions">
        <button type="button" className="button primary" disabled={isBusy} onClick={handleSubmit}>
          Predlozi rezoluciju
        </button>
      </div>
    </section>
  );
}

export default UnResolutionComposer;
