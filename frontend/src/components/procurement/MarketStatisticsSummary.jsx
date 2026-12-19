import { formatRoundedCurrency } from '../../utils/displayNumber';
import { formatIndex, formatPercent, formatUnits, lastValue, sumLast } from '../../utils/industryStatisticsUi';
import { DataTable, GamePanel } from '../ui';

function resolveLeader(companies, categoryKey) {
  let leader = null;
  companies.forEach((company) => {
    const point = company.series.at(-1);
    const share = categoryKey === 'all' ? point?.marketShare : point?.shareByCategory?.[categoryKey];
    if (share !== null && share !== undefined && share > 0 && (!leader || share > leader.share)) leader = { name: company.name, share };
  });
  return leader;
}

const show = (value, format) => (value === null || value === undefined ? '-' : format(value));

function summaryColumns(companies) {
  const flow = (key) => (category) => formatUnits(sumLast(category.series, key));
  const state = (key, format) => (category) => show(lastValue(category.series, key), format);
  return [
    { key: 'label', label: 'Kategorija' },
    { key: 'orders', label: 'Porudžbine', align: 'right', render: flow('orderUnits') },
    { key: 'value', label: 'Vrijednost', align: 'right', render: (category) => formatRoundedCurrency(sumLast(category.series, 'orderValue')) },
    {
      key: 'unitPrice', label: 'Cijena / kom', align: 'right',
      render: (category) => {
        const units = sumLast(category.series, 'orderUnits');
        return category.key !== 'all' && units > 0 ? formatRoundedCurrency(sumLast(category.series, 'orderValue') / units) : '-';
      }
    },
    { key: 'delivered', label: 'Isporučeno', align: 'right', render: flow('deliveredUnits') },
    { key: 'offers', label: 'Ponude', align: 'right', render: state('offerCount', String) },
    { key: 'stock', label: 'Zaliha', align: 'right', render: state('stockUnits', formatUnits) },
    { key: 'backlog', label: 'Zaostalo', align: 'right', render: state('backlogUnits', formatUnits) },
    { key: 'hhi', label: 'HHI', align: 'right', render: state('hhi', formatIndex) },
    {
      key: 'leader', label: 'Lider (udio)',
      render: (category) => {
        const leader = resolveLeader(companies, category.key);
        return leader ? `${leader.name} (${formatPercent(leader.share)})` : '-';
      }
    }
  ];
}

// Presek trzista po kategoriji za poslednja 4 zavrsena poteza (REQ-SW-182).
function MarketStatisticsSummary({ categories, companies }) {
  return (
    <GamePanel title="Presjek tržišta - posljednja 4 poteza">
      <p className="ui-muted">Tokovi su zbir posljednja 4 završena poteza; ponuda, zaliha, zaostale narudžbine i HHI su stanje na kraju posljednjeg poteza.</p>
      <DataTable label="Presjek tržišta" columns={summaryColumns(companies)} rows={categories} rowKey="key"
        rowClassName={(category) => (category.key === 'all' ? 'procurement-total-row' : undefined)} emptyTitle="Nema kategorija" />
    </GamePanel>
  );
}

export default MarketStatisticsSummary;
