import { formatRoundedNumber } from '../../utils/displayNumber';
import { Chip, FillBar, GameButton, GamePanel } from '../ui';

function StateArmyCard({ simulationId, army, showState, detail, canOpen }) {
  const readiness = detail?.readiness;
  const known = detail && !detail.error;
  const readinessRatio = known && readiness !== null && readiness !== undefined ? Number(readiness) / 100 : null;

  return (
    <GamePanel as="article" chamfered={false} className="state-army-card">
      <header className="state-army-card-head">
        <strong className="ui-title">{army.name}</strong>
        <span className="state-army-card-bp">{formatRoundedNumber(army.points)} BP</span>
      </header>
      {showState ? <span className="ui-muted">{army.stateName}</span> : null}
      <div className="state-section-actions">
        {known ? (
          <Chip tone={detail.activeBattleCount > 0 ? 'red' : 'green'}>
            {detail.activeBattleCount > 0 ? `U bitci · ${detail.activeBattleCount}` : 'Van bitke'}
          </Chip>
        ) : (
          <span className="ui-muted">
            {!canOpen ? 'Detalji pripadaju vlasniku vojske' : detail?.error ? 'Detalji nisu dostupni' : 'Učitavanje popune i bitaka…'}
          </span>
        )}
      </div>
      <dl className="state-army-facts">
        <div><dt>Aktivni</dt><dd>{formatRoundedNumber(army.activeSoldiers)}</dd></div>
        <div><dt>Rezerva</dt><dd>{formatRoundedNumber(army.formationSoldiers)}</dd></div>
      </dl>
      <label className="state-army-readiness">
        Popuna puškom: {!known ? '—' : readiness === null ? '— (nema ljudstva)' : `${Math.round(readiness)}%`}
        <FillBar motionKey={`vojska:${army.id}`} ratio={readinessRatio} label="Popuna puškom" tone={readinessRatio !== null && readinessRatio < 0.7 ? 'warn' : ''} />
      </label>
      <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/armies/${army.id}`} disabled={!canOpen}>
        Otvori vojsku
      </GameButton>
    </GamePanel>
  );
}

export default StateArmyCard;
