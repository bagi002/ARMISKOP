import { useEffect, useState } from 'react';
import { resolveDeadlineOptions } from '../../utils/contractTermsUi';
import { COUNTER_PARAMETERS, SCHEDULE_LABELS, currentCounterValue, describeCounterChange, formatCounterValue, toCounterPayload } from '../../utils/negotiationChangeUi';
import { GameButton } from '../ui';
import ProcurementNotice from './ProcurementNotice';

const MAX_ROUNDS = 3;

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

// „Sta se mijenja“: uslov, trenutna i nova vrijednost prije slanja kontraponude.
function CounterChangePreview({ change }) {
  return (
    <section className="procurement-change-summary" aria-label="Sta se mijenja">
      <h4>Sta se mijenja</h4>
      {change.changed ? (
        <p className="procurement-change-row">
          <span>{change.label}</span>
          <span className="ui-muted">{change.from}</span>
          <span aria-hidden="true">→</span>
          <strong>{change.to}</strong>
        </p>
      ) : <p className="ui-muted">Nova vrijednost je ista kao trenutna ({change.from}); kontraponuda ne mijenja trenutnu vrijednost uslova.</p>}
    </section>
  );
}

// Kontraponuda drzave: korekcija jednog parametra; kompanija je ispostuje uz izmjenu ostalih ili je odbija (REQ-SW-178).
function NegotiationCounterForm({ negotiation, timeline, isBusy, onCounter }) {
  const [parameter, setParameter] = useState('quantity');
  const [value, setValue] = useState(() => currentCounterValue(negotiation, 'quantity'));
  const isFinal = negotiation.round >= MAX_ROUNDS;
  const lastCounter = negotiation.lastCounter;
  const change = describeCounterChange(negotiation, parameter, value, timeline);

  useEffect(() => {
    setValue(currentCounterValue(negotiation, parameter));
  }, [negotiation.id, negotiation.offerVersion, parameter]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (value === '' || value === null) return;
    onCounter(toCounterPayload(parameter, value));
  };

  return (
    <form className="procurement-counter-form" onSubmit={handleSubmit}>
      <h4>Kontraponuda (krug {negotiation.round} od {MAX_ROUNDS})</h4>
      <p className="ui-muted">
        Trazi izmjenu jednog uslova. Kompanija ga postuje ako moze, uz korekciju ostalih uslova, ili odbija kontraponudu i ostavlja prethodnu ponudu.
      </p>
      {lastCounter ? (
        <ProcurementNotice tone={lastCounter.accepted ? 'green' : 'gold'}>
          Posljednja kontraponuda ({lastCounter.label}): {lastCounter.accepted ? 'prihvacena' : `odbijena. ${lastCounter.reason ?? ''}`}
        </ProcurementNotice>
      ) : null}
      <div className="co-fields procurement-terms-grid">
        <label>
          Uslov za izmjenu
          <select value={parameter} onChange={(event) => setParameter(event.target.value)} disabled={isFinal}>
            {COUNTER_PARAMETERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label>
          Nova vrijednost{parameter === 'advanceShare' || parameter === 'requestedDiscount' ? ' (%)' : ''}
          <CounterValueField parameter={parameter} value={value} onChange={setValue} timeline={timeline} />
          <span className="ui-muted">Trenutno: {formatCounterValue(parameter, currentCounterValue(negotiation, parameter), timeline)}</span>
        </label>
      </div>
      <CounterChangePreview change={change} />
      <div className="co-actions">
        <GameButton type="submit" disabled={isBusy || isFinal || value === ''}>
          {isFinal ? 'Ovo je posljednja ponuda' : 'Posalji kontraponudu'}
        </GameButton>
      </div>
    </form>
  );
}

export default NegotiationCounterForm;
