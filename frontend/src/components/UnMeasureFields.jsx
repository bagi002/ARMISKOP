import { formatUnEntityOptionLabel } from '../utils/simulationUnUi';
import { isUnWarMeasureType } from '../utils/simulationUnMeasureUi';

// Parametri jedne mere kao odredbe rezolucije (REQ-SW-203); okvir kartice daje UnProvisionCard.
function UnMeasureFields({ measure, memberStates, warOptions, onChange }) {
  const { measureType } = measure;
  const selectedWar = warOptions.find((war) => Number(war.warId) === Number(measure.warId)) ?? null;
  const toggleState = (stateId) => {
    const key = String(stateId);
    const stateIds = measure.stateIds.includes(key)
      ? measure.stateIds.filter((id) => id !== key)
      : [...measure.stateIds, key];
    onChange({ stateIds });
  };

  return (
    <div className="un-measure-fields">
      {isUnWarMeasureType(measureType) ? (
        warOptions.length === 0 ? (
          <p className="ui-muted">Trenutno nema aktivnih ratova na koje bi se mjera odnosila.</p>
        ) : (
          <div className="un-form-grid">
            <label>
              Rat
              <select value={measure.warId} onChange={(event) => onChange({ warId: event.target.value, warSide: '' })}>
                <option value="">Izaberi aktivan rat</option>
                {warOptions.map((war) => (
                  <option key={war.warId} value={war.warId}>{war.warName}</option>
                ))}
              </select>
            </label>
            {measureType === 'war_entry' && selectedWar ? (
              <label>
                Strana na koju članice ulaze
                <select value={measure.warSide} onChange={(event) => onChange({ warSide: event.target.value })}>
                  <option value="">Izaberi stranu</option>
                  <option value="A">Strana A: {selectedWar.sideAName}</option>
                  <option value="B">Strana B: {selectedWar.sideBName}</option>
                </select>
              </label>
            ) : null}
          </div>
        )
      ) : null}

      {measureType === 'economic_aid' ? (
        <div className="un-form-grid">
          <label>
            Iznos po državi (EUR)
            <input type="number" min={1} value={measure.amountPerState} onChange={(event) => onChange({ amountPerState: event.target.value })} />
          </label>
          <label>
            Broj rata (jedna rata po potezu)
            <input
              type="number"
              min={1}
              max={40}
              value={measure.installmentCount}
              onChange={(event) => onChange({ installmentCount: event.target.value })}
            />
          </label>
        </div>
      ) : null}

      <div className="un-measure-targets">
        <span className="un-field-label">{measureType === 'economic_aid' ? 'Primaoci pomoći' : 'Članice na koje se mjera odnosi'}</span>
        <div className="un-state-chips">
          {memberStates.map((memberState) => {
            const isSelected = measure.stateIds.includes(String(memberState.stateId));
            return (
              <button
                key={memberState.stateId}
                type="button"
                aria-pressed={isSelected}
                className={`un-state-chip${isSelected ? ' is-selected' : ''}`}
                onClick={() => toggleState(memberState.stateId)}
              >
                {formatUnEntityOptionLabel(memberState)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default UnMeasureFields;
