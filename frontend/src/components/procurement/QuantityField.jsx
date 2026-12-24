import { formatInteger } from '../../utils/procurementUi';
import { FormField, GameButton } from '../ui';

// Količina sa prečicama do granica koje igrač ionako prepisuje: sva roba sa stanja i najveća narudžba (REQ-SW-1463).
function QuantityField({ value, offer, error, onChange }) {
  const presets = [
    { key: 'stock', label: 'Sve sa stanja', amount: Number(offer.freeStock) },
    { key: 'max', label: 'Najviše', amount: Number(offer.maxOrderQuantity) }
  ].filter(({ amount }, index, all) => amount > 0 && all.findIndex((entry) => entry.amount === amount) === index);
  return (
    <div className="procurement-quantity">
      <FormField label="Količina" error={error}>
        <input type="number" min={1} step={1} required inputMode="numeric" value={value ?? ''} onChange={(event) => onChange(event.target.value)} />
      </FormField>
      {presets.map(({ key, label, amount }) => (
        <GameButton key={key} size="small" aria-pressed={Number(value) === amount} onClick={() => onChange(String(amount))}>{label} ({formatInteger(amount)})</GameButton>
      ))}
    </div>
  );
}

export default QuantityField;
