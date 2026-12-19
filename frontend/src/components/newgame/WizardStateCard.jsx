const formatThousands = (value) => Math.round((Number(value) || 0) / 1000).toLocaleString('sr-RS');

function describeSlot(slot, nationality) {
  return [
    `${formatThousands(slot.territoryKm2)} hilj. km²`,
    Number(slot.startingBudgetEur) > 0 ? `${formatThousands(slot.startingBudgetEur)} hilj. EUR` : '',
    slot.kind === 'confederation' ? `konfederacija (${slot.memberCount})` : '',
    slot.kind === 'member' ? `republika · ${slot.confederationName}` : '',
    nationality ?? ''
  ].filter(Boolean).join(' · ');
}

// Kartica države u koraku "Države" (REQ-SW-579, REQ-SW-612, REQ-SW-961): boja države je iz scenarija,
// budžet se prikazuje samo kad ga šablon zadaje; samostalna igra ima dugme izbora, a mrežna igra izbor igrača (ili vlade države).
function WizardStateCard({ slot, value, options, isSingle, nationality, onChange }) {
  const owner = options.find((option) => option.value === value);
  const mine = isSingle && value === 0;
  const style = {
    ...(slot.color ? { '--ng-state-color': slot.color } : {}),
    ...(owner?.color && !isSingle ? { '--ng-owner-color': owner.color } : {})
  };
  return (
    <li className={`ng-state-card${mine ? ' is-selected' : ''}${slot.kind === 'member' ? ' is-member' : ''}`} style={style}>
      <div className="ng-state-head">
        <strong>{slot.label}</strong>
        <span>{describeSlot(slot, nationality)}</span>
        {slot.hint && mine ? <em className="ng-slot-hint">{slot.hint}</em> : null}
      </div>
      {isSingle ? (
        <button type="button" className="ng-state-pick" aria-pressed={mine} onClick={() => onChange(slot.key, 0)}>
          {mine ? '✓ Moja država' : 'Izaberi'}
        </button>
      ) : (
        <select aria-label={`Ko vodi ${slot.label}`} value={String(value)}
          onChange={(event) => {
            const raw = event.target.value;
            onChange(slot.key, /^\d+$/.test(raw) ? Number(raw) : raw);
          }}>
          {options.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
        </select>
      )}
    </li>
  );
}

export default WizardStateCard;
