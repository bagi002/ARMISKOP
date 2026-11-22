import { Link } from 'react-router-dom';
import { categoryLabel, formatMoney, formatPercent } from '../../utils/procurementUi';
import { FillBar, GamePanel } from '../ui';
import CompanyMetrics from './CompanyMetrics';
import CompanyStatusChip from './CompanyStatusChip';

const STATUS_ACCENTS = { healthy: 'green', caution: 'gold', crisis: 'red' };
const initialsOf = (name) => String(name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

// Kartica firme u pregledu industrije: inicijali, specijalnost, kapacitet, stanje, novac, udeli i sazetak poslednje sjednice (REQ-SW-633).
function IndustryCompanyCard({ simulationId, company }) {
  const shares = Object.entries(company.shares ?? {}).filter(([, share]) => share > 0).sort((left, right) => right[1] - left[1]);
  const techLevels = Object.entries(company.techLevels ?? {}).filter(([, level]) => level > 0);
  const detailPath = `/simulations/${simulationId}/companies/${company.id}/overview`;

  return (
    <GamePanel as="article" accent={STATUS_ACCENTS[company.status] ?? 'none'} className="companies-card">
      <header className="companies-card-head">
        <span className="companies-card-logo" aria-hidden="true">{initialsOf(company.name)}</span>
        <div className="companies-card-title">
          <h3><Link to={detailPath}>{company.name}</Link></h3>
          <p className="ui-muted">{categoryLabel(company.primaryCategory)} · {company.productCount} proizvoda · kapacitet {Math.round(company.capacityPoints ?? 0)} bod./pot.</p>
        </div>
        <CompanyStatusChip status={company.status} />
      </header>
      <CompanyMetrics items={[
        { label: 'Novac', value: formatMoney(company.cash) },
        { label: 'Dobit · 4 poteza', value: formatMoney(company.finance.operatingProfit4), negative: company.finance.operatingProfit4 < 0 },
        { label: 'Prihod · 4 poteza', value: formatMoney(company.finance.revenue4) },
        { label: 'Isporuke na vrijeme', value: formatPercent(company.onTimeRate, 0) }
      ]} />
      <div className="companies-score">
        <span>Ciljevi</span>
        <FillBar ratio={company.goalScore ?? 0} label={`Ostvarenje ciljeva: ${company.name}`} />
        <strong>{formatPercent(company.goalScore, 0)}</strong>
      </div>
      <details className="companies-card-details">
        <summary>Strategija i pozicija na trzistu</summary>
        <p>{company.missionTitle}</p>
        <p className="companies-card-line">
          <span className="ui-muted">Tehnologija: </span>
          {techLevels.map(([category, level]) => `${categoryLabel(category)} ${Math.round(level * 100)}`).join(' · ') || '-'}
        </p>
        <p className="companies-card-line">
          <span className="ui-muted">Udeli: </span>
          {shares.map(([category, share]) => `${categoryLabel(category)} ${formatPercent(share, 0)}`).join(' · ') || 'jos bez prodaje'}
        </p>
        {company.focus ? (
          <p className="companies-card-focus"><span className="ui-muted">Poslednja sjednica: </span>{company.focus}</p>
        ) : null}
      </details>
      <Link className="companies-card-link" to={detailPath}>Otvori kompaniju <span aria-hidden="true">→</span></Link>
    </GamePanel>
  );
}

export default IndustryCompanyCard;
