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
          Predlozena modernizacija
          <select value={selectedSuggestion} onChange={handleSuggestionChange} disabled={isDisabled}>
            {suggestions.map((suggestion) => (
              <option key={suggestion} value={suggestion}>
                {suggestion}
              </option>
            ))}
            <option value={CUSTOM_NAME_OPTION_VALUE}>Novi naziv (rucni unos)</option>
          </select>
        </label>
      ) : null}

      <label>
        Novi naziv naoruzanja
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Unesi naziv modernizovanog naoruzanja"
          disabled={isDisabled}
        />
      </label>
    </>
  );
}

export default ArmyWeaponModernizeNameField;
