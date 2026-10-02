import { useEffect, useState } from 'react';
import { resolveDeadlineOptions } from '../../utils/contractTermsUi';
import { formatInteger, formatPercent, formatTurn } from '../../utils/procurementUi';

const MAX_ROUNDS = 3;

const PARAMETERS = [
  { value: 'quantity', label: 'Kolicina' },
  { value: 'advanceShare', label: 'Avans' },
  { value: 'deliveryByTurn', label: 'Rok isporuke' },
  { value: 'requestedDiscount', label: 'Popust' },
  { value: 'scheduleKind', label: 'Dinamika isporuke' }
];

const SCHEDULE_LABELS = { standard: 'Serije kako se proizvedu', all_at_once: 'Sve odjednom' };

// Trenutna vrednost parametra u ponudi (zelja kupca ili prva varijanta kompanije) kao pocetna vrednost polja.
function currentValue(negotiation, parameter) {
  const first = negotiation.variants[0];
  switch (parameter) {
    case 'quantity': return negotiation.quantity;
    case 'advanceShare': return Math.round((negotiation.desired.advanceShare ?? first?.advanceShare ?? 0) * 100);
    case 'deliveryByTurn': return negotiation.desired.deliveryByTurn ?? first?.lastDeliveryTurn ?? '';
    case 'requestedDiscount': return Math.round((negotiation.discount ?? 0) * 1000) / 10;
    default: return negotiation.desired.scheduleKind ?? 'standard';
  }
}

function describeCurrent(negotiation, parameter, timeline) {
  const value = currentValue(negotiation, parameter);
  if (parameter === 'quantity') return `${formatInteger(value)} kom`;
  if (parameter === 'deliveryByTurn') return value === '' ? 'bez roka' : formatTurn(value, timeline);
  if (parameter === 'scheduleKind') return SCHEDULE_LABELS[value] ?? value;
  return formatPercent(Number(value) / 100, parameter === 'requestedDiscount' ? 1 : 0);
}

function toPayload(parameter, value) {
  if (parameter === 'scheduleKind') return { parameter, value };
  if (parameter === 'advanceShare' || parameter === 'requestedDiscount') return { parameter, value: Number(value) / 100 };
  return { parameter, value: Number(value) };
}

function CounterValueField({ parameter, value, onChange, timeline }) {
  if (parameter === 'deliveryByTurn') {
    return (
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {value === '' ? <option value="">Izaberi potez</option> : null}
        {resolveDeadlineOptions(timeline, value).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    );
  }
  if (parameter === 'scheduleKind') {
    return (
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(SCHEDULE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    );
  }
  const limits = {
    quantity: { min: 1, step: 1 },
    advanceShare: { min: 0, max: 100, step: 5 },
    requestedDiscount: { min: 0, max: 20, step: 0.5 }
  }[parameter];
  return <input type="number" {...limits} value={value} onChange={(event) => onChange(event.target.value)} />;
}

// Kontraponuda drzave: korekcija jednog parametra; kompanija je ispostuje uz izmjenu ostalih ili je odbija (REQ-SW-178).
function NegotiationCounterForm({ negotiation, timeline, isBusy, onCounter }) {
  const [parameter, setParameter] = useState('quantity');
  const [value, setValue] = useState(() => currentValue(negotiation, 'quantity'));
  const isFinal = negotiation.round >= MAX_ROUNDS;
  const lastCounter = negotiation.lastCounter;

  useEffect(() => {
    setValue(currentValue(negotiation, parameter));
  }, [negotiation.id, negotiation.offerVersion, parameter]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (value === '' || value === null) return;
    onCounter(toPayload(parameter, value));
  };

  return (
    <form className="procurement-counter-form" onSubmit={handleSubmit}>
      <h4>Kontraponuda (krug {negotiation.round} od {MAX_ROUNDS})</h4>
      <p className="muted-text">
        Trazi izmjenu jednog uslova. Kompanija ga postuje ako moze, uz korekciju ostalih uslova, ili odbija kontraponudu i ostavlja prethodnu ponudu.
      </p>
      {lastCounter ? (
        <p className={`procurement-badge ${lastCounter.accepted ? 'success' : 'warning'}`}>
          Posljednja kontraponuda ({lastCounter.label}): {lastCounter.accepted ? 'prihvacena' : `odbijena. ${lastCounter.reason ?? ''}`}
        </p>
      ) : null}
      <div className="form-grid procurement-terms-grid">
        <label>
          Uslov za izmjenu
          <select value={parameter} onChange={(event) => setParameter(event.target.value)} disabled={isFinal}>
            {PARAMETERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label>
          Nova vrijednost{parameter === 'advanceShare' || parameter === 'requestedDiscount' ? ' (%)' : ''}
          <CounterValueField parameter={parameter} value={value} onChange={setValue} timeline={timeline} />
          <span className="muted-text">Trenutno: {describeCurrent(negotiation, parameter, timeline)}</span>
        </label>
      </div>
      <div className="form-actions">
        <button type="submit" className="button secondary" disabled={isBusy || isFinal || value === ''}>
          {isFinal ? 'Ovo je posljednja ponuda' : 'Posalji kontraponudu'}
        </button>
      </div>
    </form>
  );
}

export default NegotiationCounterForm;
