import { formatEur } from '../utils/cityEconomyUi';
import { buildIncomeSegments, formatShare } from '../utils/stateEconomyStatsUi';
import { formatGdpPerCapita } from '../utils/stateGdpUi';
import { OCCUPATION_PENALTY_PERCENT } from '../utils/cityOccupationUi';

function StateIncomeCard({ state }) {
  const segments = buildIncomeSegments(state.turnIncomeBreakdown);
  const hasIncome = state.turnIncome !== null && state.turnIncome !== undefined;

  return (
    <article className="state-stats-card">
      <header className="state-stats-card-head">
        <h3>Ekonomija</h3>
        <span className="muted-text">procena za sledeci potez</span>
      </header>
      <div className="state-stats-headline">
        <strong>{hasIncome ? formatEur(state.turnIncome) : '-'}</strong>
        <span className="muted-text">prihod po potezu</span>
      </div>
      {segments.length > 0 ? (
        <>
          <div className="state-stats-bar" role="img" aria-label="Struktura prihoda po potezu">
            {segments.map((segment) => (
              <span
                key={segment.key}
                className={`state-stats-bar-part ${segment.tone}`}
                style={{ width: `${segment.percent}%` }}
                title={`${segment.label}: ${formatEur(segment.value)} (${formatShare(segment.percent)})`}
              />
            ))}
          </div>
          <ul className="state-stats-legend">
            {segments.map((segment) => (
              <li key={segment.key}>
                <span className={`state-stats-dot ${segment.tone}`} aria-hidden="true" />
                <span>{segment.label}</span>
                <strong>{formatEur(segment.value)}</strong>
                <span className="muted-text">{formatShare(segment.percent)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted-text">Drzava trenutno nema prihod po potezu.</p>
      )}
      {state.occupiedCityCount > 0 ? (
        <p className="state-stats-note negative" title="Okupirani gradovi tokom rata daju umanjen porez i profit fabrika">
          {state.occupiedCityCount} okupiranih gradova: -{OCCUPATION_PENALTY_PERCENT}% prihoda
          (-{formatEur(state.occupationPenalty)} po potezu) do mirovnog sporazuma
        </p>
      ) : null}
      <dl className="state-stats-facts">
        <div title="Prihod po potezu podeljen brojem stanovnika drzave">
          <dt>BDP po stanovniku</dt>
          <dd>{formatGdpPerCapita(state.gdpPerCapita)}</dd>
        </div>
      </dl>
    </article>
  );
}

export default StateIncomeCard;
