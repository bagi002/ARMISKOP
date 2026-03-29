function StateFieldset({ index, stateDraft, onChange, onDelete, canDelete }) {
  const updateField = (field, value) => {
    onChange(index, field, value);
  };

  return (
    <fieldset className="state-fieldset">
      <legend>Drzava #{index + 1}</legend>
      <div className="form-grid">
        <label>
          Naziv drzave
          <input
            type="text"
            value={stateDraft.name}
            onChange={(event) => updateField('name', event.target.value)}
            placeholder="npr. Federacija Sever"
            required
          />
        </label>

        <label>
          Pocetni budzet (EUR)
          <input
            type="number"
            min="0"
            step="0.01"
            value={stateDraft.startingBudgetEur}
            onChange={(event) => updateField('startingBudgetEur', event.target.value)}
            placeholder="npr. 150000.00"
            required
          />
        </label>

        <label>
          Teritorija (km^2)
          <input
            type="number"
            min="0"
            step="1"
            value={stateDraft.territoryKm2}
            onChange={(event) => updateField('territoryKm2', event.target.value)}
            placeholder="npr. 25000"
            required
          />
        </label>
      </div>
      <div className="fieldset-actions">
        <button type="button" className="button ghost" onClick={() => onDelete(index)} disabled={!canDelete}>
          Obrisi drzavu
        </button>
      </div>
    </fieldset>
  );
}

export default StateFieldset;
