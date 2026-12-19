import { useMemo, useState } from 'react';
import UnResolutionBasics from './UnResolutionBasics';
import UnResolutionPreview from './UnResolutionPreview';
import UnResolutionProvisions from './UnResolutionProvisions';
import { createDefaultResolutionDraft } from '../utils/simulationUnUi';
import { hasProvisions } from '../utils/simulationUnResolutionDraftUi';

function ComposerStep({ number, title, hint, children }) {
  return (
    <section className="un-composer-step">
      <header className="un-composer-step-head">
        <span>{number}</span>
        <div>
          <h4>{title}</h4>
          <p className="ui-muted">{hint}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

// Predlog rezolucije: koraci levo, zivi pregled i slanje desno (REQ-SW-203, REQ-SW-204).
function UnResolutionComposer({ memberStates, resolutions, mandateWarOptions = [], imfLoanProposals = [], majorityThreshold, isBusy, onCreateResolution, onCreated }) {
  const [draft, setDraft] = useState(createDefaultResolutionDraft());
  const pendingTargetIds = useMemo(
    () => new Set(
      resolutions
        .filter((resolution) => resolution.status === 'pending')
        .flatMap((resolution) => (resolution.supersedes ?? []).map((target) => Number(target.resolutionId)))
    ),
    [resolutions]
  );
  const supersedableResolutions = useMemo(
    () => resolutions.filter((resolution) => resolution.isEnforced && !pendingTargetIds.has(Number(resolution.id))),
    [pendingTargetIds, resolutions]
  );

  const handleSubmit = async () => {
    if (await onCreateResolution(draft)) {
      setDraft(createDefaultResolutionDraft());
      onCreated?.();
    }
  };

  if (memberStates.length === 0) {
    return (
      <section className="un-block">
        <header className="un-block-head">
          <h3>Predlog rezolucije</h3>
          <p className="ui-muted">Rezoluciju može predložiti samo aktivna članica UN.</p>
        </header>
      </section>
    );
  }

  return (
    <section className="un-block un-composer">
      <header className="un-block-head">
        <h3>Predlog rezolucije</h3>
        <p className="ui-muted">
          Vrsta kaže da li je rezolucija nova, mijenja ili ukida postojeće. Sadržaj cine odredbe koje se slobodno kombinuju,
          a svako pravilo može važiti za sve članice ili samo za izabrane.
        </p>
      </header>

      <div className="un-composer-layout">
        <div className="un-composer-main">
          <ComposerStep number="1" title="Osnovni podaci" hint="Naziv, predlagač, vrsta i obrazloženje.">
            <UnResolutionBasics
              draft={draft}
              memberStates={memberStates}
              supersedableResolutions={supersedableResolutions}
              onDraftChange={setDraft}
            />
          </ComposerStep>

          {hasProvisions(draft) ? (
            <ComposerStep number="2" title="Odredbe" hint="Dodaj samo ono sto je potrebno; potrebna je bar jedna odredba.">
              <UnResolutionProvisions draft={draft} memberStates={memberStates} mandateWarOptions={mandateWarOptions}
                imfLoanProposals={imfLoanProposals} onDraftChange={setDraft} />
            </ComposerStep>
          ) : null}
        </div>

        <UnResolutionPreview
          draft={draft}
          memberStates={memberStates}
          mandateWarOptions={mandateWarOptions}
          imfLoanProposals={imfLoanProposals}
          supersedableResolutions={supersedableResolutions}
          majorityThreshold={majorityThreshold}
          isBusy={isBusy}
          onSubmit={handleSubmit}
        />
      </div>
    </section>
  );
}

export default UnResolutionComposer;
