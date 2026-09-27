import { useMemo, useState } from 'react';
import UnClauseGroup from './UnClauseGroup';
import UnResolutionBasics from './UnResolutionBasics';
import UnRuleList from './UnRuleList';
import {
  buildResolutionRulesPayload,
  createDefaultResolutionDraft,
  describeWarMandateDraft,
  isRuleFreeResolutionType,
  setClauseValue,
  toggleClauseType,
  unClauseGroups
} from '../utils/simulationUnUi';
import { describeUnMeasureDraft, isUnMeasureType } from '../utils/simulationUnMeasureUi';

function UnResolutionComposer({
  memberStates,
  resolutions,
  mandateWarOptions = [],
  majorityThreshold,
  isBusy,
  onCreateResolution,
  onCreated
}) {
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
      (resolution) =>
        resolution.isEnforced &&
        !pendingTransitionTargetIds.has(Number(resolution.id)) &&
        (draft.resolutionType !== 'replacement' ||
          (resolution.resolutionType !== 'war_mandate' && !isUnMeasureType(resolution.resolutionType)))
    ),
    [draft.resolutionType, pendingTransitionTargetIds, resolutions]
  );
  const selectedTransitionTarget = supersedableResolutions.find(
    (resolution) => Number(resolution.id) === Number(
      draft.resolutionType === 'replacement' ? draft.replacesResolutionId : draft.repealsResolutionId
    )
  );
  const isReplacement = draft.resolutionType === 'replacement';
  const isRepeal = draft.resolutionType === 'repeal';
  const isWarMandate = draft.resolutionType === 'war_mandate';
  const isRuleFree = isRuleFreeResolutionType(draft.resolutionType);
  const hasLimits = draft.clauses.limit.enabled.length > 0;

  const handleSubmit = async () => {
    const isSuccess = await onCreateResolution(draft);

    if (isSuccess) {
      setDraft(createDefaultResolutionDraft());
      onCreated?.();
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
          Predlog moze uvesti nove trajne mere, u celosti zameniti postojecu rezoluciju, jednokratno je ukinuti, dati UN vojskama mandat u ratu
          ili doneti meru sa parametrima (obaveza ulaska u rat, ekonomska pomoc, zabrana ulaska u rat, embargo na trgovinu oruzjem, finansijske sankcije).
          Predlagac automatski glasa ZA, a potrebno je {majorityThreshold} glasova ZA.
        </p>
      </header>

      <section className="un-composer-step">
        <header className="un-composer-step-head">
          <span>1</span>
          <div>
            <h4>Osnovni podaci</h4>
            <p className="muted-text">Definisi vrstu, predlagaca, cilj i obrazlozenje.</p>
          </div>
        </header>
        <UnResolutionBasics
          draft={draft}
          memberStates={memberStates}
          supersedableResolutions={supersedableResolutions}
          mandateWarOptions={mandateWarOptions}
          onDraftChange={setDraft}
        />
      </section>

      {!isRuleFree ? (
        <section className="un-composer-step">
          <header className="un-composer-step-head">
            <span>2</span>
            <div>
              <h4>Trajne mere</h4>
              <p className="muted-text">Dodaj samo ogranicenja, obaveze i sankcije koje su potrebne.</p>
            </div>
          </header>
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
        </section>
      ) : null}

      <section className="un-composer-step">
        <header className="un-composer-step-head">
          <span>{isRuleFree ? '2' : '3'}</span>
          <div>
            <h4>Pregled predloga</h4>
            <p className="muted-text">Provjeri sadrzaj prije slanja na glasanje.</p>
          </div>
        </header>
        <div className="un-preview">
          {isReplacement || isRepeal ? (
            <p className="muted-text">
              {selectedTransitionTarget
                ? isReplacement
                  ? `Usvajanjem nova rezolucija postaje "Na snazi", a rezolucija #${selectedTransitionTarget.resolutionNumber} · ${selectedTransitionTarget.title} prestaje da vazi.`
                  : `Usvajanjem se ukida rezolucija #${selectedTransitionTarget.resolutionNumber} · ${selectedTransitionTarget.title}. Ova odluka nema trajne mere i dobija status "Usvojena".`
                : `Izaberi rezoluciju na snazi koja ce biti ${isReplacement ? 'zamenjena' : 'ukinuta'} ako predlog bude usvojen.`}
            </p>
          ) : null}
          {isWarMandate ? <p className="muted-text">{describeWarMandateDraft(draft, mandateWarOptions)}</p> : null}
          {isUnMeasureType(draft.resolutionType) ? (
            <p className="muted-text">{describeUnMeasureDraft(draft, memberStates, mandateWarOptions)}</p>
          ) : null}
          {!isRuleFree ? (
            <UnRuleList rules={previewRules} emptyText="Dodaj bar jednu meru da bi rezolucija imala trajno dejstvo." />
          ) : null}
        </div>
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
