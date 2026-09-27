import { formatUnEntityOptionLabel } from '../utils/simulationUnUi';
import { isUnWarMeasureType, resolveMeasureOption } from '../utils/simulationUnMeasureUi';

function UnMeasureFields({ draft, memberStates, warOptions, onDraftChange }) {
  const { measure, resolutionType } = draft;
  const selectedWar = warOptions.find((war) => Number(war.warId) === Number(measure.warId)) ?? null;
  const setMeasure = (patch) => onDraftChange({ ...draft, measure: { ...measure, ...patch } });
  const toggleState = (stateId) => {
    const key = String(stateId);
    const stateIds = measure.stateIds.includes(key)
      ? measure.stateIds.filter((id) => id !== key)
      : [...measure.stateIds, key];
    setMeasure({ stateIds });
  };

  return (
    <div className="un-measure-fields">
      <p className="un-measure-effect">{resolveMeasureOption(resolutionType)?.effect}</p>

      {isUnWarMeasureType(resolutionType) ? (
        warOptions.length === 0 ? (
          <p className="muted-text">Trenutno nema aktivnih ratova na koje bi se mera odnosila.</p>
        ) : (
          <div className="un-form-grid">
            <label>
              Rat
              <select value={measure.warId} onChange={(event) => setMeasure({ warId: event.target.value, warSide: '' })}>
                <option value="">Izaberi aktivan rat</option>
                {warOptions.map((war) => (
                  <option key={war.warId} value={war.warId}>{war.warName}</option>
                ))}
              </select>
            </label>
            {resolutionType === 'war_entry' && selectedWar ? (
              <label>
                Strana na koju clanice ulaze
                <select value={measure.warSide} onChange={(event) => setMeasure({ warSide: event.target.value })}>
                  <option value="">Izaberi stranu</option>
                  <option value="A">Strana A: {selectedWar.sideAName}</option>
                  <option value="B">Strana B: {selectedWar.sideBName}</option>
                </select>
              </label>
            ) : null}
          </div>
        )
      ) : null}

      {resolutionType === 'economic_aid' ? (
        <div className="un-form-grid">
          <label>
            Iznos po drzavi (EUR)
            <input
              type="number"
              min={1}
              value={measure.amountPerState}
              onChange={(event) => setMeasure({ amountPerState: event.target.value })}
            />
          </label>
          <label>
            Broj rata (jedna rata po potezu)
            <input
              type="number"
              min={1}
              max={40}
              value={measure.installmentCount}
              onChange={(event) => setMeasure({ installmentCount: event.target.value })}
            />
          </label>
        </div>
      ) : null}

      <fieldset className="un-measure-states">
        <legend>{resolutionType === 'economic_aid' ? 'Primaoci pomoci' : 'Clanice na koje se mera odnosi'}</legend>
        {memberStates.map((memberState) => (
          <label key={memberState.stateId} className="un-measure-state">
            <input
              type="checkbox"
              checked={measure.stateIds.includes(String(memberState.stateId))}
              onChange={() => toggleState(memberState.stateId)}
            />
            {formatUnEntityOptionLabel(memberState)}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

export default UnMeasureFields;
