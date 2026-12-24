import { useEffect, useRef, useState } from 'react';
import useInvalidFocus from '../../hooks/useInvalidFocus';
import { resolveDeadlineOptions } from '../../utils/contractTermsUi';
import { COUNTER_PARAMETERS, SCHEDULE_LABELS, currentCounterValue, describeCounterChange, formatCounterValue, toCounterPayload } from '../../utils/negotiationChangeUi';
import { MARKET_FORM_LIMITS as LIMITS, validateCounterValue } from '../../utils/marketFormValidation';
import { FormField, GameButton } from '../ui';
import ProcurementNotice from './ProcurementNotice';

const MAX_ROUNDS = 3;
const COUNTER_HELP = {
  quantity: ' · cijeli broj, najmanje 1',
  advanceShare: ` · od 0 do ${LIMITS.maxAdvancePercent} %`,
  requestedDiscount: ` · od 0 do ${LIMITS.maxDiscountPercent} %`
};
const VALUE_LABELS = { quantity: 'Tražena količina', advanceShare: 'Traženi avans (%)', deliveryByTurn: 'Posljednja isporuka do', requestedDiscount: 'Traženi popust (%)', scheduleKind: 'Tražena dinamika' };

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
    quantity: { min: 1, step: 1 },
    advanceShare: { min: 0, max: 100, step: 5 },
    requestedDiscount: { min: 0, max: 20, step: 0.5 }
  }[parameter];
  return <input {...fieldProps} type="number" inputMode="decimal" {...limits} value={value} onChange={(event) => onChange(event.target.value)} />;
}

// Kontraponuda drzave: korekcija jednog parametra; kompanija je ispostuje uz izmjenu ostalih ili je odbija (REQ-SW-178).
// REQ-SW-1051: prag nove vrijednosti kao na serveru, greška uz polje i fokus na polje poslije neuspjelog slanja.
// Nacrt (uslov i vrijednost) drži pregovor, da se razlika mijenja dok igrač upisuje (REQ-SW-1386). Uslov se bira jednim
// klikom, a razlika (`difference`) stoji odmah ispod polja (REQ-SW-1463).
function NegotiationCounterForm({ negotiation, draft, timeline, isBusy, onCounter, difference, children }) {
  const { parameter, value } = draft;
  const [valueError, setValueError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [isSending, setSending] = useState(false);
  const formRef = useRef(null);
  useInvalidFocus(formRef, attempt);
  const isFinal = negotiation.round >= MAX_ROUNDS;
  const lastCounter = negotiation.lastCounter;
  const change = describeCounterChange(negotiation, parameter, value, timeline);

  useEffect(() => { setValueError(''); }, [negotiation.id, negotiation.offerVersion, parameter]);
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
    <form ref={formRef} className="negotiation-side procurement-counter-form" noValidate onSubmit={handleSubmit}>
      <h4>Moja kontraponuda</h4>
      <div className="negotiation-side-scroll">
        {lastCounter && !lastCounter.accepted ? (
          <ProcurementNotice tone="gold">Kompanija je odbila izmjenu ({lastCounter.label}). {lastCounter.reason ?? ''}</ProcurementNotice>
        ) : null}
        {isFinal ? <p className="ui-muted">Iskoristio si sve krugove. Potpiši ponudu ili odustani.</p> : (
          <>
            <div className="negotiation-parameters" role="group" aria-label="Uslov za izmjenu">
              {COUNTER_PARAMETERS.map((option) => (
                <GameButton key={option.value} size="small" aria-pressed={option.value === parameter} onClick={() => draft.selectParameter(option.value)}>{option.label}</GameButton>
              ))}
            </div>
            <div className="co-fields procurement-terms-grid">
              <FormField label={VALUE_LABELS[parameter]} error={valueError}
                help={`U ponudi: ${formatCounterValue(parameter, currentCounterValue(negotiation, parameter), timeline)}${COUNTER_HELP[parameter] ?? ''}`}>
                <CounterValueField parameter={parameter} value={value} timeline={timeline}
                  onChange={(next) => { draft.setValue(next); setValueError(''); }} />
              </FormField>
            </div>
            <p className="visually-hidden" role="status">{change.changed ? `${change.label}: ${change.from} → ${change.to}` : ''}</p>
            {difference}
            <p className="ui-muted">Jedan uslov po krugu. Kompanija može prilagoditi ostale; ako odbije, ova ponuda i dalje važi.</p>
          </>
        )}
      </div>
      <div className="co-actions">
        {children}
        {isFinal ? null : (
          <GameButton type="submit" busy={isBusy && isSending} busyLabel="Kompanija razmatra…" disabled={isBusy && !isSending}>Pošalji kontraponudu</GameButton>
        )}
      </div>
    </form>
  );
}

export default NegotiationCounterForm;
