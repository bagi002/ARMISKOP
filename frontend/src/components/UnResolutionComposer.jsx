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

function UnResolutionComposer({ memberStates, majorityThreshold, isBusy, onCreateResolution }) {
  const [draft, setDraft] = useState(createDefaultResolutionDraft());
  const previewRules = useMemo(() => buildResolutionRulesPayload(draft), [draft]);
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
          Rezolucija se sastavlja od mera: dodaj samo one koje su ti potrebne. Predlagac automatski glasa ZA, a za
          usvajanje je potrebno {majorityThreshold} glasova ZA.
        </p>
      </header>

      <UnResolutionBasics draft={draft} memberStates={memberStates} onDraftChange={setDraft} />

      <div className="un-clause-board">
        {unClauseGroups.map((clauseGroup) => (
          <UnClauseGroup
            key={clauseGroup.kind}
            clauseGroup={clauseGroup}
            clauseState={draft.clauses[clauseGroup.kind]}
            isDisabled={clauseGroup.kind === 'sanction' && !hasLimits}
            disabledHint="Prvo dodaj bar jednu obavezu clanice da bi sankcije imale sta da prate."
            onToggleType={(ruleType) => setDraft((previous) => toggleClauseType(previous, clauseGroup.kind, ruleType))}
            onValueChange={(ruleType, value) =>
              setDraft((previous) => setClauseValue(previous, clauseGroup.kind, ruleType, value))
            }
          />
        ))}
      </div>

      <section className="un-preview">
        <h4 className="un-subhead">Sadrzaj rezolucije</h4>
        <UnRuleList rules={previewRules} emptyText="Dodaj bar jednu meru da bi rezolucija imala dejstvo." />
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
