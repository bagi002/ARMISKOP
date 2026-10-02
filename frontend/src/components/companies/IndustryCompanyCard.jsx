import { Link } from 'react-router-dom';
import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatMoney, formatPercent } from '../../utils/procurementUi';
import CompanyMetrics from './CompanyMetrics';

// Kartica firme u pregledu industrije: misija i glavna kategorija, stanje, novac, udeli i sazetak poslednje sjednice.
function IndustryCompanyCard({ simulationId, company }) {
  const shares = Object.entries(company.shares ?? {}).filter(([, share]) => share > 0).sort((left, right) => right[1] - left[1]);
  const techLevels = Object.entries(company.techLevels ?? {}).filter(([, level]) => level > 0);

  return (
    <article className={`panel-card companies-card status-${company.status}`}>
      <header className="companies-card-head">
        <div>
          <h3><Link to={`/simulations/${simulationId}/companies/${company.id}/overview`}>{company.name}</Link></h3>
          <p className="muted-text">{categoryLabel(company.primaryCategory)} · {company.productCount} proizvoda</p>
        </div>
        <span className={`procurement-badge status-${company.status}`}>{COMPANY_STATUS_LABELS[company.status] ?? company.status}</span>
      </header>
      <CompanyMetrics items={[
        { label: 'Novac', value: formatMoney(company.cash) },
        { label: 'Dobit · 4 poteza', value: formatMoney(company.finance.operatingProfit4), negative: company.finance.operatingProfit4 < 0 },
        { label: 'Prihod · 4 poteza', value: formatMoney(company.finance.revenue4) },
        { label: 'Isporuke na vrijeme', value: formatPercent(company.onTimeRate, 0) }
      ]} />
      <div className="companies-score"><span>Ciljevi</span><meter min="0" max="1" value={company.goalScore ?? 0} aria-label={`Ostvarenje ciljeva: ${company.name}`} /><strong>{formatPercent(company.goalScore, 0)}</strong></div>
      <details className="companies-card-details"><summary>Strategija i pozicija na trzistu</summary>
      <p>{company.missionTitle}</p>
      <p className="companies-card-line">
        <span className="muted-text">Tehnologija: </span>
        {techLevels.map(([category, level]) => `${categoryLabel(category)} ${Math.round(level * 100)}`).join(' · ') || '-'}
      </p>
      <p className="companies-card-line">
        <span className="muted-text">Udeli: </span>
        {shares.map(([category, share]) => `${categoryLabel(category)} ${formatPercent(share, 0)}`).join(' · ') || 'jos bez prodaje'}
      </p>
      {company.focus ? (
        <p className="companies-card-focus"><span className="muted-text">Poslednja sjednica: </span>{company.focus}</p>
      ) : null}
      </details>
      <Link className="companies-card-link" to={`/simulations/${simulationId}/companies/${company.id}/overview`}>Otvori kompaniju <span aria-hidden="true">→</span></Link>
    </article>
  );
}

export default IndustryCompanyCard;
