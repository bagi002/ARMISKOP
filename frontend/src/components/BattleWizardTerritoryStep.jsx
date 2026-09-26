import { resolveFrontScalePercent } from '../utils/simulationBattleUi';
import BattleMapPlacement from './map/BattleMapPlacement';

function TerritoryBudget({ label, availability, requested }) {
  if (!availability) {
    return null;
  }

  const remaining = availability.available - requested;

  return (
    <div className={`territory-budget ${remaining < 0 ? 'over' : ''}`}>
      <span className="territory-budget-label">{label}</span>
      <dl>
        <div>
          <dt>Ukupno</dt>
          <dd>{availability.territories.toLocaleString('sr-RS')} km2</dd>
        </div>
        <div>
          <dt>Rezervisano</dt>
          <dd>{availability.reserved.toLocaleString('sr-RS')} km2</dd>
        </div>
        <div>
          <dt>Raspolozivo</dt>
          <dd>{availability.available.toLocaleString('sr-RS')} km2</dd>
        </div>
        <div>
          <dt>Posle ove bitke</dt>
          <dd className={remaining < 0 ? 'negative' : 'positive'}>{remaining.toLocaleString('sr-RS')} km2</dd>
        </div>
      </dl>
    </div>
  );
}

function FrontScalePreview({ targetTerritory, backlineTerritory }) {
  if (targetTerritory <= 0 || backlineTerritory <= 0) {
    return <p className="muted-text">Unesi ciljanu teritoriju i zaledje da bi video skalu fronta.</p>;
  }

  const originPercent = resolveFrontScalePercent(0, targetTerritory, backlineTerritory);
  const thresholdPercent = resolveFrontScalePercent(
    Math.ceil(targetTerritory * 0.5),
    targetTerritory,
    backlineTerritory
  );

  return (
    <div className="front-scale-preview">
      <div className="front-scale-track">
        <span className="front-scale-zone defender" style={{ width: `${originPercent}%` }} />
        <span className="front-scale-zone attacker" style={{ left: `${originPercent}%`, width: `${100 - originPercent}%` }} />
        <span className="front-scale-mark origin" style={{ left: `${originPercent}%` }} />
        <span className="front-scale-mark threshold" style={{ left: `${thresholdPercent}%` }} />
      </div>
      <div className="front-scale-labels">
        <span>-{backlineTerritory} km2 zaledje</span>
        <span>0</span>
        <span>prag {Math.ceil(targetTerritory * 0.5)} km2</span>
        <span>{targetTerritory} km2 cilj</span>
      </div>
    </div>
  );
}

function BattleWizardTerritoryStep({ draft, onChange, attackerAvailability, defenderAvailability, battleMap, isBusy }) {
  const targetTerritory = Number(draft.targetTerritory) || 0;
  const backlineTerritory = Number(draft.backlineTerritory) || 0;

  return (
    <div className="battle-wizard-panel">
      <div className="battle-wizard-fields">
        <label>
          Ciljana teritorija (km2)
          <input
            type="number"
            min="1"
            step="1"
            value={draft.targetTerritory}
            onChange={(event) => onChange({ targetTerritory: event.target.value })}
            disabled={isBusy}
            required
          />
        </label>
        <label>
          Zaledje napadaca (km2)
          <input
            type="number"
            min="1"
            step="1"
            value={draft.backlineTerritory}
            onChange={(event) => onChange({ backlineTerritory: event.target.value })}
            disabled={isBusy}
            required
          />
        </label>
      </div>

      <p className="war-modal-note">
        U ovoj verziji vazi odnos 1:1 - ciljana teritorija ne sme biti veca od zaledja koje napadac stavlja u bitku.
        Rezervacije sprecavaju da se ista teritorija obeca u vise bitaka i oslobadjaju se tek po zavrsetku bitke.
      </p>

      <div className="territory-budget-grid">
        <TerritoryBudget label="Zaledje napadaca" availability={attackerAvailability} requested={backlineTerritory} />
        <TerritoryBudget label="Cilj u odbrambenoj drzavi" availability={defenderAvailability} requested={targetTerritory} />
      </div>

      <FrontScalePreview targetTerritory={targetTerritory} backlineTerritory={backlineTerritory} />

      {battleMap?.status === 'loading' ? <p className="muted-text">Ucitavanje mape...</p> : null}
      {battleMap?.status === 'ready' ? (
        <BattleMapPlacement
          record={battleMap.record}
          context={battleMap.context}
          preview={battleMap.preview}
          attackerStateId={battleMap.attackerStateId}
          defenderStateId={battleMap.defenderStateId}
          frontWidth={draft.frontWidth}
          onPlace={(mapPlacement) => onChange({ mapPlacement })}
          onWidthChange={(frontWidth) => onChange({ frontWidth })}
          isBusy={isBusy}
        />
      ) : null}
    </div>
  );
}

export default BattleWizardTerritoryStep;
