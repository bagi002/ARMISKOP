import { useId } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import { resolveCompanySectionKeys } from '../../../utils/companyAccessUi';
import { COMPANY_STATUS_LABELS } from '../../../utils/companyUi';
import { categoryLabel, formatInteger, formatMoney, formatPercent } from '../../../utils/procurementUi';
import { isProductWithdrawn } from '../../../utils/productLifecycleUi';
import { Dossier } from '../../komanda';
import { GameTabPanels, GameTabs } from '../../ui';
import { SECTION_COMPONENTS } from '../CompanyDetailView';
import CompanyOverviewDesk from './CompanyOverviewDesk';

function CompanyFacts({ company }) {
  const profit = company.finance.operatingProfit4;
  const facts = [
    { label: 'Novac', value: formatMoney(company.cash) },
    { label: 'Prihod · 4 poteza', value: formatMoney(company.finance.revenue4) },
    { label: 'Dobit · 4 poteza', value: formatMoney(profit), tone: profit < 0 ? 'bad' : undefined },
    { label: 'Kapacitet', value: `${formatInteger(company.capacityPoints)} bod./pot.` },
    { label: 'Isporuke na vrijeme', value: formatPercent(company.onTimeRate, 0) }
  ];
  return (
    <dl className="ks-company-facts">
      {facts.map(({ label, value, tone }) => <div key={label}><dt>{label}</dt><dd className={tone ? `ks-tone-${tone}` : undefined}>{value}</dd></div>)}
    </dl>
  );
}

// Dosije kompanije (REQ-SW-1389). Igrač ima Pregled i Proizvode, a GM iste sekcije kao u postojećem prikazu.
function CompanyDossier({ simulationId, section, summary, data, onSectionChange, empty }) {
  const { canUseGmTools } = useMultiplayer();
  const groupId = useId();
  const { detail } = data;
  if (!detail) return <Dossier isLoading={data.isLoading || (Boolean(summary) && !data.error)} error={summary || !empty ? data.error : ''} onRetry={data.reload} empty={empty} />;

  const { company } = detail;
  const keys = resolveCompanySectionKeys(canUseGmTools);
  const activeKey = keys.includes(section) ? section : keys[0];
  const tabs = keys.map((key) => ({
    key, label: SECTION_COMPONENTS[key].label,
    badge: key === 'products' ? detail.products.filter((product) => !isProductWithdrawn(product)).length : undefined
  }));
  const Section = activeKey === 'overview' ? CompanyOverviewDesk : SECTION_COMPONENTS[activeKey].Component;
  return (
    <Dossier title={company.name}
      subtitle={`${company.code} · ${categoryLabel(company.primaryCategory)} / ${categoryLabel(company.secondaryCategory)} · ${COMPANY_STATUS_LABELS[company.status] ?? company.status}`}
      score={formatPercent(company.goalScore, 0)} scoreNote="ostvarenje ciljeva"
      nav={<GameTabs tabs={tabs} groupId={groupId} activeKey={activeKey} onChange={onSectionChange} label="Pregled izabrane kompanije" />}>
      <CompanyFacts company={company} />
      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeKey}>
        <div className="ks-section-stack ks-company-section" key={company.id}>
          <Section simulationId={simulationId} detail={detail} summary={summary} setDetail={data.setDetail} onIndustryChanged={data.refreshIndustry} />
        </div>
      </GameTabPanels>
    </Dossier>
  );
}

export default CompanyDossier;
