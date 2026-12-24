import { useState } from 'react';
import useIndustryStatistics from '../../hooks/useIndustryStatistics';
import { MARKET_METRICS, colorItems, formatPercent, formatUnits } from '../../utils/industryStatisticsUi';
import StatisticsMetricPanel from '../statistics/StatisticsMetricPanel';
import MarketStatisticsSummary from './MarketStatisticsSummary';
import { EmptyState, ErrorState, LoadingState } from '../ui';

function buildShareMetrics(categoryKey) {
  const isAll = categoryKey === 'all';
  return [
    {
      key: `share-${categoryKey}`,
      label: 'Udio',
      format: formatPercent,
      note: 'Udio firme u porudžbinama izabrane kategorije (za "Ukupno" po vrijednosti) u posljednja 4 poteza; potez bez porudžbina nema vrijednost.',
      read: (point) => (isAll ? point.marketShare : point.shareByCategory?.[categoryKey])
    },
    {
      key: `orders-${categoryKey}`,
      label: 'Porudžbine (kom)',
      format: formatUnits,
      note: 'Komadi koje je firma ugovorila u potezu.',
      read: (point) => (isAll ? point.orderUnits : point.ordersByCategory?.[categoryKey])
    }
  ];
}

// Kartica "Statistika" na marketu: kretanje trzista po kategorijama i udeli kompanija (REQ-SW-182).
function MarketStatisticsTab({ simulationId }) {
  const { record, error, isLoading } = useIndustryStatistics(simulationId);
  const [shareCategory, setShareCategory] = useState('all');

  if (error) return <ErrorState title="Statistika tržišta nije učitana" message={error} />;
  if (isLoading) return <LoadingState message="Učitavanje statistike tržišta…" />;
  if (record.turns.length === 0) {
    return <EmptyState title="Još nema statistike" message="Statistika tržišta se pojavljuje poslije sljedećeg poteza sa kompanijama." />;
  }

  const categories = colorItems(record.market.categories);
  const companies = colorItems(record.companies).map((company) => ({ ...company, label: company.name }));
  const shareMetrics = buildShareMetrics(shareCategory);

  return (
    <div className="procurement-stack">
      <MarketStatisticsSummary categories={record.market.categories} companies={record.companies} />
      <StatisticsMetricPanel
        title="Tržište po kategorijama"
        metricSelect
        metrics={MARKET_METRICS}
        items={categories}
        turns={record.turns}
        nameLabel="Kategorija"
        emptyText="Izaberi bar jednu kategoriju sa podacima za ovaj pokazatelj."
        defaultSelectedIds={categories.filter((category) => category.id !== 'all').map((category) => category.id)}
      />
      <StatisticsMetricPanel
        key={shareCategory}
        title="Kompanije na tržištu"
        metrics={shareMetrics}
        items={companies}
        turns={record.turns}
        nameLabel="Kompanija"
        emptyText="U izabranoj kategoriji još nema porudžbina."
        toolbarExtra={(
          <select value={shareCategory} aria-label="Kategorija" onChange={(event) => setShareCategory(event.target.value)}>
            {record.market.categories.map((category) => <option key={category.key} value={category.key}>{category.label}</option>)}
          </select>
        )}
      />
    </div>
  );
}

export default MarketStatisticsTab;
