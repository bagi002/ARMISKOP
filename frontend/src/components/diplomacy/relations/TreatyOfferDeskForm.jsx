import { OFFER_VALID_TURNS } from '../../../../../shared/diplomacy/index.js';
import useTreatyOfferDraft from '../../../hooks/useTreatyOfferDraft';
import { PASSAGE_DIRECTIONS } from '../../../utils/diplomacyUi';
import { WorkForm } from '../../komanda';
import { FormField } from '../../ui';

// "Ponudi sporazum" u Komandnom stolu (REQ-SW-1285): isti nacrt, pravila i zahtjev kao TreatyOfferForm.
function TreatyOfferDeskForm({ initialTargetId, initialKind, stateId, states, limits, busy, error, onSubmit, onCancel }) {
  const draft = useTreatyOfferDraft({ initialTargetId, initialKind, stateId, states, limits, onSubmit });
  const { definition } = draft;
  return (
    <WorkForm submitLabel="Pošalji ponudu" busyLabel="Slanje…" busy={busy} submitError={draft.toStateId ? draft.denial : 'Nema države kojoj se može poslati ponuda.'}
      error={error} onSubmit={draft.submit} onCancel={onCancel}
      note={(
        <p className="ks-tone-quiet">
          {limits?.summary ? `${limits.summary} ` : ''}Ponuda važi {OFFER_VALID_TURNS} poteza. Odgovor stiže kao depeša.
        </p>
      )}>
      <FormField label="Vrsta sporazuma">
        <select value={draft.kind} onChange={(event) => draft.changeKind(event.target.value)} data-autofocus>
          {draft.kinds.map((item) => <option key={item.key} value={item.key} disabled={item.blocked}>{item.label}</option>)}
        </select>
      </FormField>
      <FormField label="Druga država">
        <select value={draft.toStateId} onChange={(event) => draft.setToStateId(event.target.value)}>
          {draft.targets.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
        </select>
      </FormField>
      {definition.minTurns !== null ? (
        <FormField label="Trajanje u potezima" help={`Od ${definition.minTurns} do ${definition.maxTurns} poteza.`}>
          <input type="number" min={definition.minTurns} max={definition.maxTurns} value={draft.durationTurns}
            onChange={(event) => draft.setDurationTurns(event.target.value)} />
        </FormField>
      ) : <p className="ks-tone-quiet">Savez nema rok. Raskida se najavom 2 poteza unaprijed.</p>}
      {draft.kind === 'passage' ? (
        <FormField label="Prolaz vojske">
          <select value={draft.direction} onChange={(event) => draft.setDirection(event.target.value)}>
            {Object.entries(PASSAGE_DIRECTIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </FormField>
      ) : null}
    </WorkForm>
  );
}

export default TreatyOfferDeskForm;
