import { resolveFormationBadge } from '../../utils/armyFormationUi';
import { formatRoundedNumber } from '../../utils/displayNumber';

const VISIBLE_UNITS = 6;

// Najjace jedinice vojske; klik otvara naoruzanje jedinice (REQ-SW-271).
function ArmyUnitsCard({ units, onOpenUnit, onOpenStructure }) {
  const action = <button type="button" className="button ghost" onClick={onOpenStructure}>Raspored →</button>;
  return (
    <section className="panel-card army-card">
      <header className="army-card-head">
        <h2>Jedinice</h2>
        <span className="muted-text">{units.length} ukupno · po poenima</span>
        <div className="army-card-head-action">{action}</div>
      </header>
      {units.length === 0 ? <p className="muted-text">Vojska jos nema jedinica.</p> : (
        <ul className="army-unit-list">
          {units.slice(0, VISIBLE_UNITS).map((unit) => {
            const badge = resolveFormationBadge(unit);
            return (
              <li key={unit.id}>
                <button type="button" onClick={() => onOpenUnit(unit.id)}>
                  <span className="army-unit-name">
                    <strong>{unit.displayName}</strong>
                    <small>
                      {unit.parentName || 'korenski nivo'}{unit.isDefault ? ' · default' : ''}
                      {badge ? <span className={`army-readiness-badge ${badge.tone}`}>{badge.label}</span> : null}
                    </small>
                  </span>
                  <span className="army-unit-num">{formatRoundedNumber(unit.totalWeaponCount ?? 0)} kom</span>
                  <span className="army-unit-num"><b>{formatRoundedNumber(unit.points ?? 0)}</b> poena</span>
                  <span className="army-unit-go" aria-hidden="true">›</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default ArmyUnitsCard;
