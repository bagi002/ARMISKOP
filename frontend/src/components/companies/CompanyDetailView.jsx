import { useId } from 'react';
import { resolveCompanySectionKeys } from '../../utils/companyAccessUi';
import { categoryLabel, formatMoney, formatPercent } from '../../utils/procurementUi';
import { isProductWithdrawn } from '../../utils/productLifecycleUi';
import DossierHeader from '../dossier/DossierHeader';
import { GameTabs, GameTabPanels } from '../ui';
import { metricTiles } from './CompanyMetrics';
import CompanyStatusChip from './CompanyStatusChip';
import CompanyAgentSection from './CompanyAgentSection';
import CompanyContractsSection from './CompanyContractsSection';
import CompanyDevelopmentSection from './CompanyDevelopmentSection';
import CompanyEditSection from './CompanyEditSection';
import CompanyFinanceSection from './CompanyFinanceSection';
import CompanyOverviewSection from './CompanyOverviewSection';
import CompanyProductionSection from './CompanyProductionSection';
import CompanyProductsSection from './CompanyProductsSection';
import { useMultiplayer } from '../../context/MultiplayerContext';

const SECTION_COMPONENTS = {
  overview: { label: 'Pregled', Component: CompanyOverviewSection },
  products: { label: 'Proizvodi', Component: CompanyProductsSection },
  production: { label: 'Proizvodnja', Component: CompanyProductionSection },
  contracts: { label: 'Ugovori', Component: CompanyContractsSection },
  finance: { label: 'Finansije', Component: CompanyFinanceSection },
  development: { label: 'Razvoj', Component: CompanyDevelopmentSection },
  agent: { label: 'Agent', Component: CompanyAgentSection },
  edit: { label: 'Uredi', Component: CompanyEditSection }
};

const initialsOf = (name) => String(name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

// Kartica jedne firme (REQ-SW-172, REQ-SW-633): DossierHeader + GameTabs. Bez canUseGmTools: samo Pregled i Proizvodi (REQ-SW-603).
function CompanyDetailView({ simulationId, section, detail, data, onSectionChange }) {
  const { company } = detail;
  const groupId = useId();
  const { canUseGmTools } = useMultiplayer();
  const sections = resolveCompanySectionKeys(canUseGmTools).map((key) => ({ key, ...SECTION_COMPONENTS[key] }));
  const active = sections.find((entry) => entry.key === section) ?? sections[0];
  const tabs = sections.map((entry) => ({
    key: entry.key,
    label: entry.label,
    badge: entry.key === 'products' ? detail.products.filter((product) => !isProductWithdrawn(product)).length : undefined
  }));
  const ActiveSection = active.Component;
  const tiles = metricTiles([
    { label: 'Novac', value: formatMoney(company.cash) },
    { label: 'Dobit · 4 poteza', value: formatMoney(company.finance.operatingProfit4), negative: company.finance.operatingProfit4 < 0 },
    { label: 'Kapacitet', value: `${Math.round(company.capacityPoints)} bod./pot.` },
    { label: 'Isporuke na vrijeme', value: formatPercent(company.onTimeRate, 0) }
  ]);

  return (
    <>
      <DossierHeader
        color={company.color}
        emblem={initialsOf(company.name)}
        eyebrow={`${company.code} · ${categoryLabel(company.primaryCategory)} / ${categoryLabel(company.secondaryCategory)}`}
        title={company.name}
        badges={<CompanyStatusChip status={company.status} />}
        relation={!canUseGmTools ? <span className="so-note">Samo pregled: status, cijene i kapacitet. Kompanijom upravlja njena uprava.</span> : null}
        tiles={tiles}
      />
      <div className="dossier-tabs">
        <GameTabs tabs={tabs} groupId={groupId} activeKey={active.key} onChange={onSectionChange} label="Pregled izabrane kompanije" />
      </div>
      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={active.key}>
        <div className="companies-section-content" key={company.id}>
          <ActiveSection simulationId={simulationId} detail={detail} setDetail={data.setDetail} onIndustryChanged={data.refreshIndustry} />
        </div>
      </GameTabPanels>
    </>
  );
}

export { SECTION_COMPONENTS };
export default CompanyDetailView;
