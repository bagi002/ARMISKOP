import { useState } from 'react';
import useIndustryStatistics from '../../hooks/useIndustryStatistics';
import { MARKET_METRICS, colorItems, formatPercent, formatUnits } from '../../utils/industryStatisticsUi';
import StatisticsMetricPanel from '../statistics/StatisticsMetricPanel';
import MarketStatisticsSummary from './MarketStatisticsSummary';

function buildShareMetrics(categoryKey) {
  const isAll = categoryKey === 'all';
  return [
    {
      key: `share-${categoryKey}`,
      label: 'Udeo',
      format: formatPercent,
      note: 'Udeo firme u porudzbinama izabrane kategorije (za "Ukupno" po vrednosti) u poslednja 4 poteza; potez bez porudzbina nema vrednost.',
      read: (point) => (isAll ? point.marketShare : point.shareByCategory?.[categoryKey])
    },
    {
      key: `orders-${categoryKey}`,
      label: 'Porudzbine (kom)',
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

  if (error) return <section className="panel-card"><p className="form-message error">{error}</p></section>;
  if (isLoading) return <section className="panel-card"><p className="muted-text">Ucitavanje statistike trzista...</p></section>;
  if (record.turns.length === 0) {
    return <section className="panel-card"><p className="muted-text">Jos nema zavrsenih poteza sa kompanijama. Statistika trzista se pojavljuje posle sledeceg poteza.</p></section>;
  }

  const categories = colorItems(record.market.categories);
  const companies = colorItems(record.companies).map((company) => ({ ...company, label: company.name }));
  const shareMetrics = buildShareMetrics(shareCategory);

  return (
    <>
      <MarketStatisticsSummary categories={record.market.categories} companies={record.companies} />
      <StatisticsMetricPanel
        title="Trziste po kategorijama"
        metrics={MARKET_METRICS}
        items={categories}
        turns={record.turns}
        nameLabel="Kategorija"
        emptyText="Izaberi bar jednu kategoriju sa podacima za ovaj pokazatelj."
        defaultSelectedIds={categories.filter((category) => category.id !== 'all').map((category) => category.id)}
      />
      <StatisticsMetricPanel
        key={shareCategory}
        title="Kompanije na trzistu"
        metrics={shareMetrics}
        items={companies}
        turns={record.turns}
        nameLabel="Kompanija"
        emptyText="U izabranoj kategoriji jos nema porudzbina."
        toolbarExtra={(
          <select value={shareCategory} aria-label="Kategorija" onChange={(event) => setShareCategory(event.target.value)}>
            {record.market.categories.map((category) => <option key={category.key} value={category.key}>{category.label}</option>)}
          </select>
        )}
      />
    </>
  );
}

export default MarketStatisticsTab;
