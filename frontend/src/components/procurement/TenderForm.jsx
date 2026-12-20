import { useRef, useState } from 'react';
import useInvalidFocus from '../../hooks/useInvalidFocus';
import { MARKET_FORM_LIMITS, validateTenderForm, withoutError } from '../../utils/marketFormValidation';
import { armyCategoryLabels } from '../../utils/simulationArmyDetailsUi';
import ArmyTargetFields from './ArmyTargetFields';
import { ErrorState, FormField, GameButton } from '../ui';

// Raspisivanje tendera: kategorija, kolicina, vojska i opcioni kriterijumi (REQ-SW-287, REQ-SW-292).
// REQ-SW-1051: pragovi kao na serveru, greška uz polje, fokus na prvo neispravno polje, busy dugme i greška servera u formi.
const EMPTY_FORM = { category: 'aircraft', quantity: '10', deadlineInTurns: '', minAttack: '', minDefense: '', minHealth: '', minPoints: '' };
const CRITERIA_FIELDS = [
  { key: 'minAttack', label: 'Min. napad' },
  { key: 'minDefense', label: 'Min. odbrana' },
  { key: 'minHealth', label: 'Min. zdravlje' },
  { key: 'minPoints', label: 'Min. poena po jedinici' }
];

function optionalNumber(value) {
  return value === '' ? null : Number(value);
}

function TenderForm({ armies, buyerStateId, initialArmyId = '', initialCategory = '', isBusy, error = '', onSubmit, onCancel, desk }) {
  const formRef = useRef(null);
  const criteriaRef = useRef(null);
  const [target, setTarget] = useState({ armyId: initialArmyId });
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, category: initialCategory || EMPTY_FORM.category }));
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  useInvalidFocus(formRef, attempt);
  const hasArmies = armies.some((army) => Number(army.stateId) === Number(buyerStateId));
  const update = (key) => (event) => {
    const { value } = event.target;
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => withoutError(previous, key));
  };
  const changeTarget = (next) => {
    setTarget(next);
    setErrors((previous) => withoutError(previous, 'armyId'));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isBusy) return;
    const found = validateTenderForm(form, target, { hasArmies });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      if (criteriaRef.current && CRITERIA_FIELDS.some(({ key }) => found[key])) criteriaRef.current.open = true;
      setAttempt((count) => count + 1);
      return;
    }
    await onSubmit({
      stateId: Number(buyerStateId), armyId: Number(target.armyId), category: form.category, quantity: Number(form.quantity),
      deadlineInTurns: optionalNumber(form.deadlineInTurns), minAttack: optionalNumber(form.minAttack),
      minDefense: optionalNumber(form.minDefense), minHealth: optionalNumber(form.minHealth),
      minPoints: optionalNumber(form.minPoints)
    });
  };
  const criteria = CRITERIA_FIELDS.map((field) => (
    <FormField key={field.key} label={field.label} help="Opciono, 0 ili više." error={errors[field.key]}>
      <input type="number" min="0" step="any" inputMode="decimal" value={form[field.key]} onChange={update(field.key)} />
    </FormField>
  ));

  return (
    <form ref={formRef} className={desk ? 'procurement-form ks-market-tender-form' : 'procurement-form'} noValidate onSubmit={handleSubmit}>
      <ArmyTargetFields armies={armies} stateId={buyerStateId} value={target} onChange={changeTarget} error={errors.armyId} />
      <div className="co-fields procurement-terms-grid">
        <FormField label="Kategorija">
          <select value={form.category} onChange={update('category')}>
            {armyCategoryLabels.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </FormField>
        <FormField label="Količina" required help={`Od 1 do ${MARKET_FORM_LIMITS.maxQuantity} kom.`} error={errors.quantity}>
          <input type="number" min="1" max={MARKET_FORM_LIMITS.maxQuantity} step="1" inputMode="numeric" value={form.quantity} onChange={update('quantity')} />
        </FormField>
        <FormField label="Isporuka za najviše (poteza)" help="Opciono, najmanje 1 potez." error={errors.deadlineInTurns}>
          <input type="number" min="1" step="1" inputMode="numeric" value={form.deadlineInTurns} placeholder="npr. 8" onChange={update('deadlineInTurns')} />
        </FormField>
        {!desk ? criteria : null}
      </div>
      {desk ? <details ref={criteriaRef}>
        <summary>Tehnički kriterijumi</summary>
        <div className="co-fields procurement-terms-grid">{criteria}</div>
      </details> : null}
      <p className="ui-muted">
        Kompanije odmah šalju ponude. Ako nijedna ne proizvodi traženu kategoriju, firma može ponuditi razvoj modela i nove linije uz veću cijenu i veći avans.
        Ako ne izabereš ponudu do kraja poteza, automatski se bira najbolje ocijenjena.
      </p>
      {error ? <ErrorState compact title="Tender nije raspisan" message={error} /> : null}
      <div className="co-actions">
        {onCancel ? <GameButton variant="ghost" disabled={isBusy} onClick={onCancel}>Odustani</GameButton> : null}
        <GameButton variant="primary" type="submit" busy={isBusy} busyLabel="Kompanije pripremaju ponude…">Raspiši tender</GameButton>
      </div>
    </form>
  );
}

export default TenderForm;
