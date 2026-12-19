import { useEffect, useRef, useState } from 'react';
import useInvalidFocus from '../../hooks/useInvalidFocus';
import { resolveDeadlineOptions } from '../../utils/contractTermsUi';
import { COUNTER_PARAMETERS, SCHEDULE_LABELS, currentCounterValue, describeCounterChange, formatCounterValue, toCounterPayload } from '../../utils/negotiationChangeUi';
import { MARKET_FORM_LIMITS as LIMITS, validateCounterValue } from '../../utils/marketFormValidation';
import { FormField, GameButton } from '../ui';
import ProcurementNotice from './ProcurementNotice';

const MAX_ROUNDS = 3;
const COUNTER_HELP = {
  quantity: ` · od 1 do ${LIMITS.maxQuantity} kom`,
  advanceShare: ` · od 0 do ${LIMITS.maxAdvancePercent} %`,
  requestedDiscount: ` · od 0 do ${LIMITS.maxDiscountPercent} %`
};

function CounterValueField({ parameter, value, onChange, timeline, ...fieldProps }) {
  if (parameter === 'deliveryByTurn') {
    return (
      <select {...fieldProps} value={value} onChange={(event) => onChange(event.target.value)}>
        {value === '' ? <option value="">Izaberi potez</option> : null}
        {resolveDeadlineOptions(timeline, value).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    );
  }
  if (parameter === 'scheduleKind') {
    return (
      <select {...fieldProps} value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(SCHEDULE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    );
  }
  const limits = {
    quantity: { min: 1, max: LIMITS.maxQuantity, step: 1 },
    advanceShare: { min: 0, max: 100, step: 5 },
    requestedDiscount: { min: 0, max: 20, step: 0.5 }
  }[parameter];
  return <input {...fieldProps} type="number" inputMode="decimal" {...limits} value={value} onChange={(event) => onChange(event.target.value)} />;
}

// „Šta se mijenja“: uslov, trenutna i nova vrijednost prije slanja kontraponude.
function CounterChangePreview({ change }) {
  return (
    <section className="procurement-change-summary" aria-label="Šta se mijenja">
      <h4>Šta se mijenja</h4>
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
// REQ-SW-1051: prag nove vrijednosti kao na serveru, greška uz polje i fokus na polje poslije neuspjelog slanja.
function NegotiationCounterForm({ negotiation, timeline, isBusy, onCounter }) {
  const [parameter, setParameter] = useState('quantity');
  const [value, setValue] = useState(() => currentCounterValue(negotiation, 'quantity'));
  const [valueError, setValueError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [isSending, setSending] = useState(false);
  const formRef = useRef(null);
  useInvalidFocus(formRef, attempt);
  const isFinal = negotiation.round >= MAX_ROUNDS;
  const lastCounter = negotiation.lastCounter;
  const change = describeCounterChange(negotiation, parameter, value, timeline);

  useEffect(() => {
    setValue(currentCounterValue(negotiation, parameter));
    setValueError('');
  }, [negotiation.id, negotiation.offerVersion, parameter]);
  useEffect(() => { if (!isBusy) setSending(false); }, [isBusy]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isBusy || isFinal) return;
    const found = validateCounterValue(parameter, value);
    setValueError(found);
    if (found) {
      setAttempt((count) => count + 1);
      return;
    }
    setSending(true);
    onCounter(toCounterPayload(parameter, value));
  };

  return (
    <form ref={formRef} className="procurement-counter-form" noValidate onSubmit={handleSubmit}>
      <h4>Kontraponuda (krug {negotiation.round} od {MAX_ROUNDS})</h4>
      <p className="ui-muted">
        Traži izmjenu jednog uslova. Kompanija ga poštuje ako može, uz korekciju ostalih uslova, ili odbija kontraponudu i ostavlja prethodnu ponudu.
      </p>
      {lastCounter ? (
        <ProcurementNotice tone={lastCounter.accepted ? 'green' : 'gold'}>
          Posljednja kontraponuda ({lastCounter.label}): {lastCounter.accepted ? 'prihvaćena' : `odbijena. ${lastCounter.reason ?? ''}`}
        </ProcurementNotice>
      ) : null}
      <div className="co-fields procurement-terms-grid">
        <FormField label="Uslov za izmjenu">
          <select value={parameter} onChange={(event) => setParameter(event.target.value)} disabled={isFinal}>
            {COUNTER_PARAMETERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </FormField>
        <FormField label={`Nova vrijednost${parameter === 'advanceShare' || parameter === 'requestedDiscount' ? ' (%)' : ''}`} error={valueError}
          help={`Trenutno: ${formatCounterValue(parameter, currentCounterValue(negotiation, parameter), timeline)}${COUNTER_HELP[parameter] ?? ''}`}>
          <CounterValueField parameter={parameter} value={value} timeline={timeline} disabled={isFinal}
            onChange={(next) => { setValue(next); setValueError(''); }} />
        </FormField>
      </div>
      <CounterChangePreview change={change} />
      <div className="co-actions">
        <GameButton type="submit" busy={isBusy && isSending} busyLabel="Kompanija razmatra…" disabled={isFinal || (isBusy && !isSending)}>
          {isFinal ? 'Ovo je posljednja ponuda' : 'Pošalji kontraponudu'}
        </GameButton>
      </div>
    </form>
  );
}

export default NegotiationCounterForm;
