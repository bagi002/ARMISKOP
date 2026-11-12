import { resolveContactSideStatus } from '../utils/battleContactUi';
import { formatPoints } from '../utils/simulationWarsUi';

function SideBar({ label, name, tone, side }) {
  const status = resolveContactSideStatus(side);
  return (
    <div className={`battle-contact-side ${tone}`}>
      <div className="battle-contact-side-head">
        <span>{label}</span>
        <strong>{name}</strong>
        <em>{status.percentLabel} snage</em>
      </div>
      <div className="battle-contact-track" role="img"
        aria-label={`${label}: ${status.percentLabel} referentne snage, prag poraza ${status.thresholdLabel}`}>
        <span className="battle-contact-fill" style={{ width: `${status.fillPercent}%` }} />
        <span className="battle-contact-threshold" style={{ left: `${status.thresholdPercent}%` }} title={`Prag poraza ${status.thresholdLabel}`} />
      </div>
      <p className="muted-text">
        {formatPoints(side.strength)} / {formatPoints(side.reference)} p. · prag poraza {status.thresholdLabel}
        {status.isBroken ? ' · ispod praga' : ''}
      </p>
    </div>
  );
}

// Bitka susreta (REQ-SW-354): trenutna snaga strane prema referentnoj i pragu poraza (napadac 40%, branilac 25%).
function BattleContactStrength({ contact, battle }) {
  return (
    <section className="panel-card battle-contact-strength" aria-label="Snaga strana prema pragovima">
      <header>
        <h3>Snaga strana</h3>
        <span className="muted-text">Radijus bitke {contact.radiusKm} km · bitka ne mijenja teritoriju</span>
      </header>
      <SideBar label="Napad" name={battle.attackerStateName} tone="attacker" side={contact.attacker} />
      <SideBar label="Odbrana" name={battle.defenderStateName} tone="defender" side={contact.defender} />
      {battle.status === 'completed' && battle.loserRole ? (
        <p className="battle-contact-result">
          Porazena strana: <strong>{battle.loserRole === 'attacker' ? battle.attackerStateName : battle.defenderStateName}</strong>
          {' '}- njene jedinice su dobile prinudno povlacenje.
        </p>
      ) : null}
    </section>
  );
}

export default BattleContactStrength;
