import { SECESSION_OUTCOMES } from '../../../shared/confederation/index.js';
import PeaceScopeOptions from './PeaceScopeOptions';

function PeaceBasicsStep({ form, isBusy, onChanged }) {
  const { draft, updateDraft, consequences } = form;

  return (
    <section className="peace-step-body">
      <label>
        Naziv sporazuma
        <input
          type="text"
          value={draft.name}
          onChange={(event) => updateDraft('name', event.target.value)}
          maxLength={120}
          autoFocus
          disabled={isBusy}
          required
        />
      </label>
      <label>
        Opis (opciono)
        <textarea
          value={draft.description}
          onChange={(event) => updateDraft('description', event.target.value)}
          maxLength={1000}
          rows={3}
          disabled={isBusy}
        />
      </label>
      <PeaceScopeOptions
        scope={draft.scope}
        secession={Boolean(form.crisis)}
        isBusy={isBusy}
        onSelect={(scope) => {
          updateDraft('scope', scope);
          onChanged();
        }}
      />
      {form.crisis && !consequences.isCeasefire ? (
        <label>
          Ishod rata za nezavisnost
          <select value={draft.secessionOutcome ?? ''} onChange={(event) => {
            updateDraft('secessionOutcome', event.target.value);
            onChanged();
          }} disabled={isBusy} required>
            <option value="">Izaberi ishod</option>
            {Object.entries(SECESSION_OUTCOMES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      ) : null}
      {consequences.isCeasefire ? (
        <label className="peace-ceasefire-duration">
          Trajanje prekida vatre (mjeseci)
          <input
            type="number"
            min="3"
            max="120"
            step="3"
            value={draft.ceasefireDurationMonths}
            onChange={(event) => {
              updateDraft('ceasefireDurationMonths', event.target.value);
              onChanged();
            }}
            disabled={isBusy}
          />
        </label>
      ) : null}
    </section>
  );
}

export default PeaceBasicsStep;
