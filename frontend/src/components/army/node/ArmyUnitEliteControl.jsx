import { MAX_ELITE_LEVEL, UNIT_ELITE_LEVELS, normalizeEliteLevel } from '../../../../../shared/weapons/unitElitePolicy.js';

// Elitnost jedinice (REQ-SW-489): izbor nivoa 1-4 i preuzimanje jaceg naoruzanja iz manje elitnih jedinica.
function ArmyUnitEliteControl({ unit, isSaving = false, onSetGroupElite, onPullFromLessElite }) {
  const level = normalizeEliteLevel(unit.eliteLevel);
  const isLowest = level === UNIT_ELITE_LEVELS[0].level;
  return (
    <div className="army-elite-control">
      <label>
        <span className="muted-text">Elitnost</span>
        <select value={level} disabled={isSaving || !onSetGroupElite} onChange={(event) => onSetGroupElite(unit, Number(event.target.value))}>
          {UNIT_ELITE_LEVELS.map((entry) => (
            <option key={entry.level} value={entry.level}>{'★'.repeat(entry.level)} {entry.label}</option>
          ))}
        </select>
      </label>
      {onPullFromLessElite ? (
        <button
          type="button"
          className="button secondary"
          disabled={isSaving || isLowest}
          title={isLowest
            ? 'Redovna jedinica nema manje elitnih od sebe; podigni elitnost'
            : 'Zamijeni najslabije naoruzanje jacim iz jedinica nize elitnosti; slabije ide njima, komad za komad'}
          onClick={() => onPullFromLessElite(unit)}
        >
          Uzmi jace iz manje elitnih
        </button>
      ) : null}
      <small className="muted-text">
        {level === MAX_ELITE_LEVEL ? 'Prva prima novo naoruzanje.' : 'Novo naoruzanje prvo ide elitnijim jedinicama.'}
      </small>
    </div>
  );
}

export default ArmyUnitEliteControl;
