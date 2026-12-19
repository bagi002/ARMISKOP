// Izbor iskljucivo postojece nacionalnosti partije (REQ-SW-641); bez podrazumijevane, igrac bira.
function NationalitySelect({ nationalities, value, onChange, label = 'Titularna nacionalnost', disabled = false, required = false }) {
  return (
    <label>
      {label}
      <select value={value ?? ''} disabled={disabled} required={required} onChange={(event) => onChange(event.target.value)}>
        <option value="">Izaberi postojeću...</option>
        {(nationalities ?? []).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select>
    </label>
  );
}

export default NationalitySelect;
