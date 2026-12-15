import { PEACEKEEPING_LIMITS } from '../../../shared/un/peacekeepingPolicy.js';

// Odredba mirovne misije: traje koliko poteza bataljon ostaje pod UN (REQ-SW-554).
function UnPeacekeepingFields({ mission, warOptions = [], onChange }) {
  return (
    <div className="un-war-kit-grid">
      <label>
        Rat
        <select value={mission.warId ?? ''} onChange={(event) => onChange({ warId: event.target.value })}>
          <option value="">Opšta misija</option>
          {warOptions.map(({ warId, warName }) => <option key={warId} value={warId}>{warName}</option>)}
        </select>
      </label>
      <label>
        Trajanje misije (poteza)
        <input
          type="number"
          min={PEACEKEEPING_LIMITS.minDurationTurns}
          max={PEACEKEEPING_LIMITS.maxDurationTurns}
          value={mission.durationTurns}
          onChange={(event) => onChange({ durationTurns: Number(event.target.value) || PEACEKEEPING_LIMITS.defaultDurationTurns })}
        />
      </label>
      <p className="ui-muted">
        Usvajanjem clanice mogu poslati bataljon u UN vojsku na taj broj poteza. UN snage se na mapi
        kreću slobodno; u borbu ulaze samo uz mandat.
      </p>
    </div>
  );
}

export default UnPeacekeepingFields;
