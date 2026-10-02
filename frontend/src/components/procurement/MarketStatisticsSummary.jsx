import { formatRoundedCurrency } from '../../utils/displayNumber';
import { formatIndex, formatPercent, formatUnits, lastValue, sumLast } from '../../utils/industryStatisticsUi';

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

// Presek trzista po kategoriji za poslednja 4 zavrsena poteza (REQ-SW-182).
function MarketStatisticsSummary({ categories, companies }) {
  return (
    <section className="panel-card economy-card stats-card">
      <h2>Presek trzista - poslednja 4 poteza</h2>
      <p className="muted-text">Tokovi su zbir poslednja 4 zavrsena poteza; ponuda, zaliha, zaostale narudzbine i HHI su stanje na kraju poslednjeg poteza.</p>
      <div className="states-table-wrap">
        <table className="states-table economy-table">
          <thead>
            <tr>
              <th>Kategorija</th>
              <th className="numeric">Porudzbine</th>
              <th className="numeric">Vrednost</th>
              <th className="numeric">Cena / kom</th>
              <th className="numeric">Isporuceno</th>
              <th className="numeric">Ponude</th>
              <th className="numeric">Zaliha</th>
              <th className="numeric">Zaostalo</th>
              <th className="numeric">HHI</th>
              <th>Lider (udeo)</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category) => {
              const units = sumLast(category.series, 'orderUnits');
              const value = sumLast(category.series, 'orderValue');
              const leader = resolveLeader(companies, category.key);
              return (
                <tr key={category.key} className={category.key === 'all' ? 'stats-total-row' : ''}>
                  <td>{category.label}</td>
                  <td className="numeric">{formatUnits(units)}</td>
                  <td className="numeric">{formatRoundedCurrency(value)}</td>
                  <td className="numeric">{category.key !== 'all' && units > 0 ? formatRoundedCurrency(value / units) : '-'}</td>
                  <td className="numeric">{formatUnits(sumLast(category.series, 'deliveredUnits'))}</td>
                  <td className="numeric">{show(lastValue(category.series, 'offerCount'), String)}</td>
                  <td className="numeric">{show(lastValue(category.series, 'stockUnits'), formatUnits)}</td>
                  <td className="numeric">{show(lastValue(category.series, 'backlogUnits'), formatUnits)}</td>
                  <td className="numeric">{show(lastValue(category.series, 'hhi'), formatIndex)}</td>
                  <td>{leader ? `${leader.name} (${formatPercent(leader.share)})` : '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default MarketStatisticsSummary;
