import { formatEur } from '../../utils/cityEconomyUi';
import { balanceSegments, resolvePotMeta, summarizePots } from '../../utils/stateBudgetPotsUi';

// Uvek vidljiv pregled namenskih budzeta (REQ-SW-307): raspodela novca i stanje svake kase; klik vodi na upravljanje.
function StateBudgetPotsStrip({ budgets, onOpen }) {
  if (!budgets?.enabled) return null;
  const segments = balanceSegments(budgets.categories);
  const summary = summarizePots(budgets);
  return (
    <section className="budget-pots-strip" aria-label="Namenski budzeti">
      <header className="budget-pots-strip-head">
        <div>
          <h2>Namenski budzeti</h2>
          <small>Ukupno {formatEur(budgets.total)} raspodeljeno u {budgets.categories.length} budzeta</small>
        </div>
        {summary.negative.length ? <span className="budget-pill is-bad">U minusu: {summary.negative.join(', ')}</span> : null}
        <button type="button" className="button" onClick={onOpen}>Upravljaj budzetima</button>
      </header>
      <div className="budget-stack-bar" role="img" aria-label="Raspodela novca po budzetima">
        {segments.filter((segment) => segment.percent > 0).map((segment) => (
          <span key={segment.key} style={{ width: `${segment.percent}%`, background: resolvePotMeta(segment.key).color }} title={`${segment.label}: ${Math.round(segment.percent)}%`} />
        ))}
      </div>
      <div className="budget-pots-chips">
        {budgets.categories.map((entry) => (
          <button key={entry.key} type="button" className="budget-pot-chip" onClick={onOpen} style={{ '--pot-color': resolvePotMeta(entry.key).color }}>
            <span><i aria-hidden="true" />{entry.label}</span>
            <strong className={entry.balance < 0 ? 'is-bad' : ''}>{formatEur(entry.balance)}</strong>
            <small>{entry.share}% priliva{entry.minimumShare > 0 ? ` | min ${entry.minimumShare}%` : ''}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export default StateBudgetPotsStrip;
