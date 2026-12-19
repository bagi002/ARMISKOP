const CUSTOM_NAME_OPTION_VALUE = '__custom-modernized-name__';

function ArmyWeaponModernizeNameField({ suggestions, value, isDisabled, onChange }) {
  const hasSuggestions = suggestions.length > 0;
  const selectedSuggestion = suggestions.includes(value) ? value : CUSTOM_NAME_OPTION_VALUE;

  const handleSuggestionChange = (event) => {
    const nextValue = event.target.value;
    onChange(nextValue === CUSTOM_NAME_OPTION_VALUE ? '' : nextValue);
  };

  return (
    <>
      {hasSuggestions ? (
        <label>
          Predložena modernizacija
          <select value={selectedSuggestion} onChange={handleSuggestionChange} disabled={isDisabled}>
            {suggestions.map((suggestion) => (
              <option key={suggestion} value={suggestion}>
                {suggestion}
              </option>
            ))}
            <option value={CUSTOM_NAME_OPTION_VALUE}>Novi naziv (ručni unos)</option>
          </select>
        </label>
      ) : null}

      <label>
        Novi naziv naoružanja
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Unesi naziv modernizovanog naoružanja"
          disabled={isDisabled}
        />
      </label>
    </>
  );
}

export default ArmyWeaponModernizeNameField;
