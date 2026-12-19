import NationalitySelect from './NationalitySelect';

// Osnovna polja drzave: naziv, tip (ili pretvaranje u konfederaciju) i boja na mapi (REQ-SW-592).
function StateEditorBasicFields({
  mode, name, onNameChange, type, onTypeChange, color, onColorChange, canConvertToConfederation, isExistingConfederation,
  nationalities, nationalityId, onNationalityChange
}) {
  return (
    <div className="form-grid modal-form-grid">
      <label>
        Naziv države
        <input
          type="text"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="npr. Savezna Republika Jug"
          required
        />
      </label>

      {mode === 'create' ? (
        <label>
          Tip države
          <select value={type} onChange={(event) => onTypeChange(event.target.value)}>
            <option value="standard">Obična država</option>
            <option value="confederation">Konfederacija</option>
          </select>
        </label>
      ) : (
        <label>
          Tip države
          <input type="text" value={isExistingConfederation ? 'Konfederacija' : 'Obična država'} readOnly />
          {canConvertToConfederation ? (
            <span className="ui-muted">Pretvaranje u KF: dugme „Pretvori u konfederaciju“ na stranici države (ručna podjela ćelija).</span>
          ) : null}
        </label>
      )}

      {mode === 'create' ? (
        <NationalitySelect nationalities={nationalities} value={nationalityId} onChange={onNationalityChange} required />
      ) : (
        <label>
          Titularna nacionalnost
          <input type="text" readOnly value={(nationalities ?? []).find((entry) => entry.id === Number(nationalityId))?.name ?? '-'} />
        </label>
      )}

      <label className="state-color-field">
        Boja na mapi
        <span className="state-color-control">
          <input type="color" value={color || '#6b8f71'} onChange={(event) => onColorChange(event.target.value)} />
          <span className="ui-muted">{color ? color : 'Automatski iz palete'}</span>
        </span>
      </label>
    </div>
  );
}

export default StateEditorBasicFields;
