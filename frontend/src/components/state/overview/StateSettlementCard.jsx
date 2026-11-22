import { Link } from 'react-router-dom';
import { formatEur } from '../../../utils/cityEconomyUi';
import { resolveExpenseColor, resolveIncomeColor } from '../../../utils/stateFinanceUi';
import { buildSettlementBars } from '../../../utils/stateSettlementUi';
import { GamePanel, LoadingState } from '../../ui';

function FlowBar({ label, bar, colorOf, tone }) {
  return (
    <div className={`so-flow tone-${tone}`}>
      <div className="so-flow-head"><span>{label}</span><strong>{formatEur(bar.total)}</strong></div>
      <div className="so-flow-track" role="img" aria-label={`${label}: ${bar.segments.map((segment) => `${segment.label} ${formatEur(segment.amount)}`).join(', ') || 'nista'}`}>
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

// "Novac ovog obracuna" (REQ-SW-622): budzet + stize - placa se = poslije obracuna, sa trakama po kategoriji
// srazmernim vecem toku i precicom na raspodjelu budzeta.
function StateSettlementCard({ finances, settlement }) {
  if (!finances.record) {
    return <GamePanel className="so-money" title="Novac ovog obracuna" chamfered={false}>{finances.error ? <p className="so-note is-error">{finances.error}</p> : <LoadingState message="Racunam obracun..." />}</GamePanel>;
  }
  const bars = buildSettlementBars(finances.record);
  const isNegative = settlement.after < 0;
  return (
    <GamePanel className="so-money" eyebrow="Sljedeci obracun" title="Novac ovog obracuna" accent={isNegative ? 'red' : 'green'} chamfered={false}>
      <div className="so-equation" aria-label="Budzet poslije obracuna">
        <span><small>Budzet</small><b>{formatEur(settlement.budget)}</b></span>
        <i aria-hidden="true">+</i>
        <span className="is-in"><small>Stize</small><b>{formatEur(settlement.inflow)}</b></span>
        <i aria-hidden="true">−</i>
        <span className="is-out"><small>Placa se</small><b>{formatEur(settlement.outflow)}</b></span>
        <i aria-hidden="true">=</i>
        <span className={`is-result${isNegative ? ' is-negative' : ''}`}><small>Poslije</small><b>{formatEur(settlement.after)}</b></span>
      </div>
      <FlowBar label="Stize" bar={bars.inflow} colorOf={resolveIncomeColor} tone="in" />
      <FlowBar label="Placa se" bar={bars.outflow} colorOf={resolveExpenseColor} tone="out" />
      <div className="so-money-actions">
        <Link className="so-link" to={{ search: '?tab=economy&view=budgets' }}>Raspodjela budzeta ›</Link>
        <Link className="so-link" to={{ search: '?tab=economy' }}>Cijela ekonomija ›</Link>
      </div>
    </GamePanel>
  );
}

export default StateSettlementCard;
