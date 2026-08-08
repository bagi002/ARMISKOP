import UnEntityBadge from './UnEntityBadge';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { categoryLabelByValue, formatUnLimitLabel } from '../utils/simulationUnUi';

function UnComplianceCard({ complianceRow }) {
  const hasViolations = complianceRow.violationCount > 0;

  return (
    <article className={`un-compliance-card${hasViolations ? ' is-violation' : ''}`}>
      <header className="un-vote-card-head">
        <div className="un-cell-title">
          <strong>{complianceRow.stateName}</strong>
          <UnEntityBadge isConfederation={complianceRow.isConfederation} />
        </div>
        <span className={`un-status ${hasViolations ? 'violation' : 'compliant'}`}>
          {hasViolations ? `${complianceRow.violationCount} prekrsaja` : 'Uskladjena'}
        </span>
      </header>

      <dl className="un-compliance-facts">
        <div>
          <dt>Kupovina sa marketa</dt>
          <dd>{complianceRow.marketPurchaseBan ? 'Zabranjena u celosti' : 'Dozvoljena'}</dd>
        </div>
        <div>
          <dt>Zabranjene kategorije</dt>
          <dd>
            {complianceRow.blockedCategories.length > 0
              ? complianceRow.blockedCategories
                  .map((categoryValue) => categoryLabelByValue[categoryValue] ?? categoryValue)
                  .join(', ')
              : 'Nema'}
          </dd>
        </div>
        <div>
          <dt>UN taksa</dt>
          <dd>
            {Number(complianceRow.unTaxPercent ?? 0).toLocaleString('sr-RS')}% ·{' '}
            {formatRoundedCurrency(complianceRow.estimatedTaxAmount)} od bruto teritorijalnog prihoda{' '}
            {formatRoundedCurrency(complianceRow.grossTerritoryIncome)} u sledecem potezu
          </dd>
        </div>
        {Number(complianceRow.budgetFine ?? 0) > 0 ? (
          <div>
            <dt>Novcana kazna</dt>
            <dd>{formatRoundedCurrency(complianceRow.budgetFine)} po potezu dok traje prekrsaj</dd>
          </div>
        ) : null}
      </dl>

      {complianceRow.limits.length > 0 ? (
        <ul className="un-limit-list">
          {complianceRow.limits.map((limit) => (
            <li key={`${limit.resolutionId}-${limit.limitType}-${limit.category ?? 'all'}`} className={limit.isViolated ? 'is-violated' : ''}>
              <span className="un-limit-rule">
                #{limit.resolutionNumber} · {limit.resolutionTitle} · {formatUnLimitLabel(limit)}
              </span>
              <span className="un-limit-value">
                Trenutno: {Math.round(limit.currentValue).toLocaleString('sr-RS')} / {Number(limit.threshold).toLocaleString('sr-RS')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">Za ovu clanicu nema definisanih pragova.</p>
      )}
    </article>
  );
}

export default UnComplianceCard;
