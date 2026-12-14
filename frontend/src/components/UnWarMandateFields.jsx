import { UN_WAR_MANDATE_MISSION_MODES } from '../../../shared/un/warMandateMissionPolicy.js';
import { canSupportSide, evaluateWarMandate, listOpposingViolations } from '../../../shared/un/warMandateRules.js';

function resolveSideName(war, side) {
  return side === 'A' ? war.sideAName : war.sideBName;
}

// Mandat UN vojske: rat, strana i tip misije (REQ-SW-203, REQ-SW-556); pravila UN-a (REQ-SW-782).
function UnWarMandateFields({ mandate, mandateWarOptions, onChange }) {
  const selectedWar = mandateWarOptions.find((war) => Number(war.warId) === Number(mandate.warId)) ?? null;
  const activeMandate = selectedWar?.activeMandate ?? null;
  const missionMode = mandate.missionMode || 'defend_only';
  const side = mandate.side || null;
  const violations = selectedWar && side ? listOpposingViolations(selectedWar, side) : [];

  if (mandateWarOptions.length === 0) {
    return <p className="ui-muted">Trenutno nema aktivnih ratova za koje bi UN vojske mogle dobiti mandat.</p>;
  }

  return (
    <div className="un-war-kit-grid">
      <label>
        Rat
        <select value={mandate.warId} onChange={(event) => onChange({ warId: event.target.value, side: '', missionMode: 'defend_only' })}>
          <option value="">Izaberi aktivan rat</option>
          {mandateWarOptions.map((war) => (
            <option key={war.warId} value={war.warId}>
              {war.warName}
            </option>
          ))}
        </select>
      </label>

      {selectedWar ? (
        <label>
          Strana koju UN vojske podrzavaju
          <select value={mandate.side} onChange={(event) => onChange({ side: event.target.value, missionMode: 'defend_only' })}>
            <option value="">Izaberi stranu</option>
            {['A', 'B'].map((option) => (
              <option key={option} value={option} disabled={activeMandate?.side === option || !canSupportSide(selectedWar, option)}>
                Strana {option}: {resolveSideName(selectedWar, option)}
                {activeMandate?.side === option ? ' (mandat vec vazi)' : ''}
                {canSupportSide(selectedWar, option) ? '' : ' (UN ne podrzava drzavu od koje se druga strana otcijepila)'}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {selectedWar ? (
        <label>
          Tip misije
          <select value={missionMode} onChange={(event) => onChange({ missionMode: event.target.value })}>
            {UN_WAR_MANDATE_MISSION_MODES.map((mode) => (
              <option
                key={mode.key}
                value={mode.key}
                disabled={Boolean(side) && !evaluateWarMandate(selectedWar, { side, missionMode: mode.key }).allowed}
              >
                {mode.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {selectedWar ? (
        <p className="ui-muted un-war-mandate-note">
          {UN_WAR_MANDATE_MISSION_MODES.find((mode) => mode.key === missionMode)?.hint}
        </p>
      ) : null}

      {side ? (
        <p className="ui-muted un-war-mandate-note">
          {selectedWar?.isUprising ? 'U ustanku UN može samo braniti postojeća područja zaštite.' : violations.length
            ? `Teske povrede protivnika: ${violations.map((entry) => entry.text).join('; ')}.`
            : 'Nema evidentirane teske povrede protivnika, pa je dozvoljena samo odbrana.'}
        </p>
      ) : null}

      {activeMandate ? (
        <p className="ui-muted un-war-mandate-note">
          Vazeci mandat: rezolucija #{activeMandate.resolutionNumber} za stranu {activeMandate.side} (
          {resolveSideName(selectedWar, activeMandate.side)}
          {activeMandate.missionMode ? `, ${activeMandate.missionMode}` : ''}
          ). Usvajanjem novog mandata on prestaje da vazi.
        </p>
      ) : null}
    </div>
  );
}

export default UnWarMandateFields;
