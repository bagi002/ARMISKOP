import { resolveDeadlineOptions } from '../../utils/contractTermsUi';
import { MARKET_FORM_LIMITS } from '../../utils/marketFormValidation';
import { FormField } from '../ui';

// Zeljeni uslovi kupca: avans, dinamika isporuke, rok i trazeni popust (REQ-SW-161).
// FormField sa pragom u pomoći i greškom uz polje (REQ-SW-1051); `errors` je opciono.
function ContractTermsFields({ terms, onChange, timeline, showQuantity = false, errors = {} }) {
  const update = (key, value) => onChange({ ...terms, [key]: value }, key);
  const deadlineOptions = resolveDeadlineOptions(timeline, terms.deliveryByTurn);

  return (
    <div className="co-fields procurement-terms-grid">
      {showQuantity ? (
        <FormField label="Količina" required help={`Od 1 do ${MARKET_FORM_LIMITS.maxQuantity} kom.`} error={errors.quantity}>
          <input type="number" min={1} max={MARKET_FORM_LIMITS.maxQuantity} step={1} inputMode="numeric" value={terms.quantity ?? ''}
            onChange={(event) => update('quantity', event.target.value)} />
        </FormField>
      ) : null}
      <FormField label="Avans (%)" help={`0 do ${MARKET_FORM_LIMITS.maxAdvancePercent} %. Prazno: po ponudi.`} error={errors.advancePercent}>
        <input type="number" min={0} max={MARKET_FORM_LIMITS.maxAdvancePercent} step={5} inputMode="decimal" value={terms.advancePercent ?? ''} placeholder="po ponudi"
          onChange={(event) => update('advancePercent', event.target.value)} />
      </FormField>
      <FormField label="Traženi popust (%)" help={`0 do ${MARKET_FORM_LIMITS.maxDiscountPercent} %.`} error={errors.discountPercent}>
        <input type="number" min={0} max={MARKET_FORM_LIMITS.maxDiscountPercent} step={1} inputMode="decimal" value={terms.discountPercent ?? ''} placeholder="0"
          onChange={(event) => update('discountPercent', event.target.value)} />
      </FormField>
      <FormField label="Dinamika isporuke">
        <select value={terms.scheduleKind ?? ''} onChange={(event) => update('scheduleKind', event.target.value)}>
          <option value="">Po ponudi kompanije</option>
          <option value="standard">Serije kako se proizvedu</option>
          <option value="all_at_once">Sve odjednom</option>
        </select>
      </FormField>
      <FormField label="Isporuka najkasnije do">
        <select value={terms.deliveryByTurn ?? ''} onChange={(event) => update('deliveryByTurn', event.target.value)}>
          <option value="">Bez roka (po ponudi kompanije)</option>
          {deadlineOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </FormField>
    </div>
  );
}

export default ContractTermsFields;
