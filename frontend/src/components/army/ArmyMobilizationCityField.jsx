// Grad mobilizacije nove jedinice (Issue #427, REQ-SW-942): samo gradovi koje drzava zvanicno posjeduje i drzi.
function ArmyMobilizationCityField({ value, cities, isSaving = false, onChange }) {
  return (
    <label>
      Grad mobilizacije
      <select value={value} disabled={isSaving} onChange={(event) => onChange(event.target.value)}>
        <option value="">Bazni / glavni grad (podrazumijevano)</option>
        {cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
      </select>
      <small>Gradovi pod okupacijom i okupirani tudji gradovi nisu dostupni.</small>
    </label>
  );
}

export default ArmyMobilizationCityField;
