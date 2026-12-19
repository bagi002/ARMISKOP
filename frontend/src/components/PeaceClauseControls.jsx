import { durationOptions, weaponCategoryOptions } from '../utils/peaceClauseDraftUi';

function ParticipantSelect({ label, value, participants, onChange, isBusy, hint = '' }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy}>
        <option value="">Izaberi aktera</option>
        {participants.map((participant) => (
          <option key={participant.id} value={participant.id}>{participant.stateName}</option>
        ))}
      </select>
      {hint ? <small className="peace-field-hint">{hint}</small> : null}
    </label>
  );
}

function NumberField({ label, value, onChange, isBusy, min, max, step = 1, suffix = '', hint = '' }) {
  return (
    <label>
      {label}{suffix ? ` (${suffix})` : ''}
      <input type="number" min={min} max={max} step={step} value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy} />
      {hint ? <small className="peace-field-hint">{hint}</small> : null}
    </label>
  );
}

function CategorySelect({ value, onChange, isBusy }) {
  return (
    <label>
      Kategorija naoružanja
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy}>
        {weaponCategoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function formatDuration(months) {
  if (months % 12 === 0) return `${months} mjeseci (${months / 12} ${months === 12 ? 'godina' : 'godine'})`;
  return `${months} mjeseci (${months / 3} poteza)`;
}

function DurationSelect({ label = 'Trajanje', value, onChange, isBusy }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy}>
        {durationOptions.map((months) => <option key={months} value={String(months)}>{formatDuration(months)}</option>)}
      </select>
    </label>
  );
}

export { CategorySelect, DurationSelect, NumberField, ParticipantSelect };
