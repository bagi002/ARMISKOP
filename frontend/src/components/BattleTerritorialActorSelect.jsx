function BattleTerritorialActorSelect({ participant, options, value, onChange, isBusy, roleLabel }) {
  const selectableOptions = options.filter((option) => !option.isEnemy);
  const enemyOptions = options.filter((option) => option.isEnemy);

  return (
    <label className="territorial-actor-field">
      Teritorijalni nosilac ({roleLabel})
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy} required>
        <option value="">
          {selectableOptions.length ? `Izaberi clanicu konfederacije ${participant.stateName}` : 'Nema raspolozive clanice'}
        </option>
        {selectableOptions.map((option) => (
          <option key={option.stateId} value={option.stateId}>
            {option.name} ({option.territories.toLocaleString('sr-RS')} km2)
          </option>
        ))}
      </select>
      <span className="territorial-actor-hint">
        {participant.stateName} nema sopstvenu teritoriju, pa cilj i zaledje bitke nosi jedna njena clanica.
        {enemyOptions.length > 0
          ? ` Nedostupne jer ratuju protiv nje: ${enemyOptions.map((option) => option.name).join(', ')}.`
          : ''}
      </span>
    </label>
  );
}

export default BattleTerritorialActorSelect;
