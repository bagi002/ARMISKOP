const CUSTOM_NAME_OPTION_VALUE = '__custom-modernized-name__';

// Naziv poslije modernizacije (REQ-SW-037, REQ-SW-1473): predefinisan, ranije korišćen, sadašnji ili ručno upisan.
function ArmyWeaponModernizeNameField({ options, plan, value, isDisabled, onChange }) {
  const selected = options.some(({ name }) => name === value) ? value : CUSTOM_NAME_OPTION_VALUE;

  return (
    <>
      <label>
        Naziv poslije modernizacije
        <select value={selected} disabled={isDisabled}
          onChange={(event) => onChange(event.target.value === CUSTOM_NAME_OPTION_VALUE ? '' : event.target.value)}>
          {options.map(({ name, note }) => <option key={name} value={name}>{name} ({note})</option>)}
          <option value={CUSTOM_NAME_OPTION_VALUE}>Upiši svoj naziv</option>
        </select>
      </label>

      <label>
        Novi naziv naoružanja
        <input type="text" value={value} onChange={(event) => onChange(event.target.value)}
          placeholder={plan[0]?.name ?? ''} disabled={isDisabled} />
      </label>

      {plan.length ? (
        <p className="ui-muted">
          Predefinisani nazivi: {plan.map(({ level, name }, index) => <span key={level}>{index ? ' → ' : ''}nivo {level} <strong>{name}</strong></span>)}
        </p>
      ) : null}
    </>
  );
}

export default ArmyWeaponModernizeNameField;
