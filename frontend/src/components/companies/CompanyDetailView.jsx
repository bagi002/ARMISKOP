import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatMoney, formatPercent } from '../../utils/procurementUi';
import { isProductWithdrawn } from '../../utils/productLifecycleUi';
import CompanyMetrics from './CompanyMetrics';
import CompanyAgentSection from './CompanyAgentSection';
import CompanyContractsSection from './CompanyContractsSection';
import CompanyDevelopmentSection from './CompanyDevelopmentSection';
import CompanyEditSection from './CompanyEditSection';
import CompanyFinanceSection from './CompanyFinanceSection';
import CompanyOverviewSection from './CompanyOverviewSection';
import CompanyProductionSection from './CompanyProductionSection';
import CompanyProductsSection from './CompanyProductsSection';
import { useMultiplayer } from '../../context/MultiplayerContext';

const SECTIONS = [
  { key: 'overview', label: 'Pregled', Component: CompanyOverviewSection },
  { key: 'products', label: 'Proizvodi', Component: CompanyProductsSection },
  { key: 'production', label: 'Proizvodnja', Component: CompanyProductionSection },
  { key: 'contracts', label: 'Ugovori', Component: CompanyContractsSection },
  { key: 'finance', label: 'Finansije', Component: CompanyFinanceSection },
  { key: 'development', label: 'Razvoj', Component: CompanyDevelopmentSection },
  { key: 'agent', label: 'Agent', Component: CompanyAgentSection },
  { key: 'edit', label: 'Uredi', Component: CompanyEditSection }
];

// Kartica jedne firme sa sekcijama (REQ-SW-172); GM izmene su u sekcijama „Agent“ i „Uredi“ (REQ-SW-173).
function CompanyDetailView({ simulationId, section, detail, data, onSectionChange }) {
  const { company } = detail;
  const { isMultiplayer } = useMultiplayer();
  const sections = isMultiplayer ? SECTIONS.filter((entry) => entry.key !== 'edit') : SECTIONS;
  const active = sections.find((entry) => entry.key === section) ?? sections[0];
  const tabs = sections.map((entry) => ({
    key: entry.key,
    label: entry.label,
    count: entry.key === 'products' ? detail.products.filter((product) => !isProductWithdrawn(product)).length : undefined
  }));
  const ActiveSection = active.Component;

  return (
    <>
      <section className={`panel-card companies-detail-head status-${company.status}`}>
        <div>
          <p className="companies-eyebrow muted-text">{company.code} · {categoryLabel(company.primaryCategory)} / {categoryLabel(company.secondaryCategory)}</p>
          <h2>{company.name}</h2>
          <span className={`procurement-badge status-${company.status}`}>{COMPANY_STATUS_LABELS[company.status] ?? company.status}</span>
        </div>
        <CompanyMetrics items={[
          { label: 'Novac', value: formatMoney(company.cash) },
          { label: 'Dobit · 4 poteza', value: formatMoney(company.finance.operatingProfit4), negative: company.finance.operatingProfit4 < 0 },
          { label: 'Razvojni fond', value: formatMoney(company.finance.developmentFund) },
          { label: 'Isporuke na vrijeme', value: formatPercent(company.onTimeRate, 0) }
        ]} />
      </section>
      <nav className="companies-sections" aria-label="Pregled izabrane kompanije">
        {tabs.map((tab) => <button key={tab.key} type="button" aria-pressed={tab.key === active.key}
          className={tab.key === active.key ? 'active' : ''} onClick={() => onSectionChange(tab.key)}>
          {tab.label}{tab.count !== undefined ? <span>{tab.count}</span> : null}
        </button>)}
      </nav>
      <div className="companies-section-content" key={company.id}>
        <ActiveSection simulationId={simulationId} detail={detail} setDetail={data.setDetail} onIndustryChanged={data.refreshIndustry} />
      </div>
    </>
  );
}

export default CompanyDetailView;
