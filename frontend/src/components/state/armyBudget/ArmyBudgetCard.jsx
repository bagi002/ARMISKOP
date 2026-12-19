import { Link } from 'react-router-dom';
import { formatEur } from '../../../utils/cityEconomyUi';
import { OBLIGATION_LABELS, describeCoverage } from '../../../utils/armyBudgetUi';

// Kartica jedne vojske: stanje, procenat priliva, pokrivenost obaveza i raspolozivo za kupovinu.
function ArmyBudgetCard({ simulationId, army, color, share, canEdit, onShareChange }) {
  const coverage = describeCoverage(army.coverageTurns);
  const lastTurn = army.lastTurnExpenses.total;
  return (
    <article className="army-budget-card" style={{ '--army-color': color }}>
      <header>
        <h3><i aria-hidden="true" /><Link to={`/simulations/${simulationId}/armies/${army.armyId}`}>{army.name}</Link></h3>
        <span className={`budget-pill ${coverage.tone}`}>{coverage.text}</span>
      </header>
      <strong className={`army-budget-balance ${army.balance < 0 ? 'is-bad' : ''}`}>{formatEur(army.balance)}</strong>
      <div className={`army-budget-coverage ${coverage.tone}`}>
        <div className="budget-meter"><span style={{ width: `${coverage.fill}%` }} /></div>
      </div>
      <dl className="army-budget-facts">
        {OBLIGATION_LABELS.map(([key, label]) => (army.obligations[key] > 0 ? (
          <div key={key}><dt>{label} / potez</dt><dd>-{formatEur(army.obligations[key])}</dd></div>
        ) : null))}
        {army.obligations.total <= 0 ? <div><dt>Obaveze / potez</dt><dd>nema</dd></div> : null}
        <div className="is-strong"><dt>Raspoloživo za kupovinu</dt><dd>{formatEur(army.spendable)}</dd></div>
        <div><dt>Potrošeno prošli potez</dt><dd>{lastTurn > 0 ? `-${formatEur(lastTurn)}` : '—'}</dd></div>
      </dl>
      <div className="army-budget-share">
        <label htmlFor={`army-share-${army.armyId}`}>Procenat priliva</label>
        <div className="budget-pot-share-row">
          <input id={`army-share-${army.armyId}`} type="range" min="0" max="100" step="1" value={Number(share) || 0} disabled={!canEdit}
            onChange={(event) => onShareChange(army.armyId, event.target.value)} />
          <span className="budget-pot-share-value">
            <input type="number" min="0" max="100" step="1" value={share ?? ''} disabled={!canEdit} aria-label={`Procenat za ${army.name}`}
              onChange={(event) => onShareChange(army.armyId, event.target.value)} />%
          </span>
        </div>
      </div>
    </article>
  );
}

export default ArmyBudgetCard;
