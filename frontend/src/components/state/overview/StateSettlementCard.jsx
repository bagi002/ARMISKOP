import { formatEur } from '../../../utils/cityEconomyUi';
import { resolveExpenseColor, resolveIncomeColor } from '../../../utils/stateFinanceUi';
import { buildSettlementBars } from '../../../utils/stateSettlementUi';
import { SETTLEMENT_LABEL } from '../../../utils/stateCommandHeaderUi';
import { ErrorState, GamePanel, LoadingState } from '../../ui';

function FlowBar({ label, bar, colorOf, tone }) {
  return (
    <div className={`so-flow tone-${tone}`}>
      <div className="so-flow-head"><span>{label}</span><strong>{formatEur(bar.total)}</strong></div>
      <div className="so-flow-track" role="img" aria-label={`${label}: ${bar.segments.map((segment) => `${segment.label} ${formatEur(segment.amount)}`).join(', ') || 'ništa'}`}>
        <div className="so-flow-fill" style={{ width: `${bar.width}%` }}>
          {bar.segments.map((segment) => (
            <span key={segment.key} title={`${segment.label}: ${formatEur(segment.amount)}`} style={{ flexGrow: segment.amount, background: colorOf(segment.key) }} />
          ))}
        </div>
      </div>
      <ul className="so-flow-top">
        {bar.segments.slice(0, 3).map((segment) => (
          <li key={segment.key}><i style={{ background: colorOf(segment.key) }} aria-hidden="true" />{segment.label}</li>
        ))}
      </ul>
    </div>
  );
}

// "Novac ovog obračuna" (REQ-SW-622, REQ-SW-956): budžet + stiže - plaća se = budžet poslije obračuna, sa trakama po
// kategoriji srazmjernim većem toku i putem do raspodjele budžeta i ekonomije (sekcija zadržava povratak na mapu).
function StateSettlementCard({ finances, settlement, onOpenSection }) {
  if (!finances.record) {
    return (
      <GamePanel className="so-money" title="Novac ovog obračuna">
        {finances.error
          ? <ErrorState compact title="Obračun nije dostupan" message={finances.error} onRetry={finances.reload} />
          : <LoadingState message="Računam obračun…" />}
      </GamePanel>
    );
  }
  const bars = buildSettlementBars(finances.record);
  const isNegative = settlement.after < 0;
  return (
    <GamePanel className="so-money" eyebrow="Sljedeći obračun" title="Novac ovog obračuna" accent={isNegative ? 'red' : 'green'}>
      <div className="so-equation" aria-label={SETTLEMENT_LABEL}>
        <span><small>Budžet</small><b>{formatEur(settlement.budget)}</b></span>
        <i aria-hidden="true">+</i>
        <span className="is-in"><small>Stiže</small><b>{formatEur(settlement.inflow)}</b></span>
        <i aria-hidden="true">−</i>
        <span className="is-out"><small>Plaća se</small><b>{formatEur(settlement.outflow)}</b></span>
        <i aria-hidden="true">=</i>
        <span className={`is-result${isNegative ? ' is-negative' : ''}`}><small>{SETTLEMENT_LABEL}</small><b>{formatEur(settlement.after)}</b></span>
      </div>
      <FlowBar label="Stiže" bar={bars.inflow} colorOf={resolveIncomeColor} tone="in" />
      <FlowBar label="Plaća se" bar={bars.outflow} colorOf={resolveExpenseColor} tone="out" />
      <div className="so-money-actions">
        <button type="button" className="so-link" onClick={() => onOpenSection('economy', { view: 'budgets' })}>Raspodjela budžeta ›</button>
        <button type="button" className="so-link" onClick={() => onOpenSection('economy')}>Cijela ekonomija ›</button>
      </div>
    </GamePanel>
  );
}

export default StateSettlementCard;
