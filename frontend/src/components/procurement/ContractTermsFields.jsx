import { resolveDeadlineOptions } from '../../utils/contractTermsUi';

// Zeljeni uslovi kupca: avans, dinamika isporuke, rok i trazeni popust (REQ-SW-161).
function ContractTermsFields({ terms, onChange, timeline, showQuantity = false }) {
  const update = (key, value) => onChange({ ...terms, [key]: value });
  const deadlineOptions = resolveDeadlineOptions(timeline, terms.deliveryByTurn);

  return (
    <div className="co-fields procurement-terms-grid">
      {showQuantity ? (
        <label>
          Kolicina
          <input type="number" min={1} step={1} value={terms.quantity ?? ''} onChange={(event) => update('quantity', event.target.value)} />
        </label>
      ) : null}
      <label>
        Avans (%)
        <input type="number" min={0} max={100} step={5} value={terms.advancePercent ?? ''} placeholder="po ponudi"
          onChange={(event) => update('advancePercent', event.target.value)} />
      </label>
      <label>
        Trazeni popust (%)
        <input type="number" min={0} max={20} step={1} value={terms.discountPercent ?? ''} placeholder="0"
          onChange={(event) => update('discountPercent', event.target.value)} />
      </label>
      <label>
        Dinamika isporuke
        <select value={terms.scheduleKind ?? ''} onChange={(event) => update('scheduleKind', event.target.value)}>
          <option value="">Po ponudi kompanije</option>
          <option value="standard">Serije kako se proizvedu</option>
          <option value="all_at_once">Sve odjednom</option>
        </select>
      </label>
      <label>
        Isporuka najkasnije do
        <select value={terms.deliveryByTurn ?? ''} onChange={(event) => update('deliveryByTurn', event.target.value)}>
          <option value="">Bez roka (po ponudi kompanije)</option>
          {deadlineOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    </div>
  );
}

export default ContractTermsFields;
