import UnAvatar from './UnAvatar';
import UnEntityBadge from './UnEntityBadge';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnLimitLabel } from '../utils/simulationUnUi';
import { listRestrictionChips } from '../utils/unMembersUi';

function limitPercent(limit) {
  const threshold = Number(limit.threshold ?? 0);
  if (threshold <= 0) return limit.currentValue > 0 ? 100 : 0;
  return Math.min(100, Math.round((Number(limit.currentValue ?? 0) / threshold) * 100));
}

// Kartica nadzora (REQ-SW-208): ogranicenja i taksa kao oznake, svaki prag kao traka trenutno / dozvoljeno.
function UnComplianceCard({ complianceRow }) {
  const hasViolations = complianceRow.violationCount > 0;
  const restrictionChips = listRestrictionChips(complianceRow);
  const fine = Number(complianceRow.budgetFine ?? 0);

  return (
    <article className={`un-card un-compliance-card${hasViolations ? ' is-violation' : ''}`}>
      <header className="un-member-card-head">
        <UnAvatar name={complianceRow.stateName} tone={hasViolations ? 'alert' : ''} />
        <div className="un-member-card-title">
          <strong>{complianceRow.stateName}</strong>
          <span><UnEntityBadge isConfederation={complianceRow.isConfederation} /></span>
        </div>
        <span className={`un-status ${hasViolations ? 'violation' : 'compliant'}`}>
          {hasViolations ? `${complianceRow.violationCount} prekrsaja` : 'Uskladjena'}
        </span>
      </header>

      <div className="un-compliance-tax">
        <span>UN taksa <strong>{Number(complianceRow.unTaxPercent ?? 0).toLocaleString('sr-RS')}%</strong></span>
        <span>{formatRoundedCurrency(complianceRow.estimatedTaxAmount)} od {formatRoundedCurrency(complianceRow.grossIncome)} bruto prihoda</span>
      </div>

      <div className="un-member-restrictions">
        {restrictionChips.length > 0
          ? restrictionChips.map((chip) => <span key={chip} className="un-restriction-chip">{chip}</span>)
          : <span className="un-restriction-chip is-clear">Kupovina bez ogranicenja</span>}
        {fine > 0 ? <span className="un-restriction-chip is-fine">Kazna {formatRoundedCurrency(fine)} / potez</span> : null}
      </div>

      {complianceRow.limits.length > 0 ? (
        <ul className="un-limit-list">
          {complianceRow.limits.map((limit) => (
            <li key={`${limit.resolutionId}-${limit.limitType}-${limit.category ?? 'all'}`} className={limit.isViolated ? 'is-violated' : ''}>
              <span className="un-limit-head">
                <span>{formatUnLimitLabel(limit)}</span>
                <strong>{Math.round(limit.currentValue).toLocaleString('sr-RS')} / {Number(limit.threshold).toLocaleString('sr-RS')}</strong>
              </span>
              <span className="un-limit-track"><span style={{ width: `${limitPercent(limit)}%` }} /></span>
              <small>Rezolucija #{limit.resolutionNumber} · {limit.resolutionTitle}</small>
            </li>
          ))}
        </ul>
      ) : <p className="muted-text">Nema pragova za ovu clanicu.</p>}
    </article>
  );
}

export default UnComplianceCard;
