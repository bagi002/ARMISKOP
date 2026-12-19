import { useState } from 'react';
import useIndustryStatistics from '../../hooks/useIndustryStatistics';
import { COMPANY_METRICS, colorItems, formatPercent, formatUnits } from '../../utils/industryStatisticsUi';
import StatisticsMetricPanel from '../statistics/StatisticsMetricPanel';
import CompanyBusinessPanel from './CompanyBusinessPanel';
import CompanyRankingTable from './CompanyRankingTable';
import { EmptyState, ErrorState, GamePanel, LoadingState } from '../ui';

const CATEGORY_METRICS = [
  { key: 'orders', label: 'Porudžbine (kom)', format: formatUnits, note: 'Komadi koje je firma ugovorila u potezu, po kategoriji.' },
  { key: 'share', label: 'Udio u kategoriji', format: formatPercent, note: 'Udio firme u porudžbinama kategorije u posljednja 4 poteza; potez bez porudžbina nema vrijednost.' }
];

function buildCategoryItems(company, categories) {
  return colorItems(categories).map((category) => ({
    ...category,
    series: company.series.map((point) => ({
      turnNumber: point.turnNumber,
      orders: point.ordersByCategory?.[category.key] ?? 0,
      share: point.shareByCategory?.[category.key] ?? null
    }))
  }));
}

// Kartica "Statistika" na stranici kompanija: poredjenje firmi kroz vreme (REQ-SW-182).
function CompaniesStatisticsView({ simulationId }) {
  const { record, error, isLoading } = useIndustryStatistics(simulationId);
  const [focusedId, setFocusedId] = useState(null);

  if (error) return <GamePanel><ErrorState message={error} /></GamePanel>;
  if (isLoading) return <GamePanel><LoadingState message="Učitavanje statistike kompanija…" /></GamePanel>;
  if (record.turns.length === 0) {
    return (
      <GamePanel>
        <EmptyState title="Još nema statistike" message="Još nema završenih poteza sa kompanijama. Statistika se pojavljuje poslije sljedećeg poteza." />
      </GamePanel>
    );
  }

  const companies = colorItems(record.companies).map((company) => ({ ...company, label: company.name }));
  const focused = companies.find((company) => company.id === Number(focusedId)) ?? companies[0];
  const companySelect = (
    <select value={focused.id} aria-label="Kompanija" onChange={(event) => setFocusedId(Number(event.target.value))}>
      {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
    </select>
  );

  return (
    <>
      <CompanyRankingTable companies={companies} />
      <CompanyBusinessPanel company={focused} turns={record.turns} title="Poslovanje kompanije" toolbarExtra={companySelect} />
      <StatisticsMetricPanel
        title="Kompanije kroz vrijeme"
        metrics={COMPANY_METRICS}
        items={companies}
        turns={record.turns}
        nameLabel="Kompanija"
        emptyText="Izaberi bar jednu kompaniju sa podacima za ovaj pokazatelj."
      />
      <StatisticsMetricPanel
        key={focused.id}
        title="Kompanija po kategorijama"
        metrics={CATEGORY_METRICS}
        items={buildCategoryItems(focused, record.categories)}
        turns={record.turns}
        nameLabel="Kategorija"
        emptyText="Kompanija nema porudžbina u izabranim kategorijama."
        toolbarExtra={companySelect}
      />
    </>
  );
}

export default CompaniesStatisticsView;
