import { useState } from 'react';
import { formatRoundedCurrency, formatRoundedNumber } from '../../utils/displayNumber';
import { formatPercent, formatUnits, lastValue, sumLast } from '../../utils/industryStatisticsUi';

const COLUMNS = [
  { key: 'cash', label: 'Novac', format: formatRoundedCurrency, read: (series) => lastValue(series, 'cash') },
  { key: 'revenue4', label: 'Prihod (4 pot.)', format: formatRoundedCurrency, read: (series) => sumLast(series, 'revenue') },
  { key: 'netFlow4', label: 'Neto tok (4 pot.)', format: formatRoundedCurrency, read: (series) => sumLast(series, 'netFlow') },
  { key: 'orderValue4', label: 'Ugovoreno (4 pot.)', format: formatRoundedCurrency, read: (series) => sumLast(series, 'orderValue') },
  { key: 'marketShare', label: 'Udeo', format: formatPercent, read: (series) => lastValue(series, 'marketShare') },
  { key: 'stockUnits', label: 'Zaliha', format: formatUnits, read: (series) => lastValue(series, 'stockUnits') },
  { key: 'backlogUnits', label: 'Zaostalo', format: formatUnits, read: (series) => lastValue(series, 'backlogUnits') },
  { key: 'openContracts', label: 'Ugovori', format: formatRoundedNumber, read: (series) => lastValue(series, 'openContracts') },
  { key: 'onTimeRate', label: 'Na vreme', format: formatPercent, read: (series) => lastValue(series, 'onTimeRate') }
];

// Uporedna tabela kompanija; klik na zaglavlje sortira po koloni (REQ-SW-182).
function CompanyRankingTable({ companies }) {
  const [sortKey, setSortKey] = useState('revenue4');
  const rows = companies.map((company) => ({
    ...company,
    values: Object.fromEntries(COLUMNS.map((column) => [column.key, column.read(company.series)]))
  }));
  rows.sort((left, right) => Number(right.values[sortKey] ?? -Infinity) - Number(left.values[sortKey] ?? -Infinity));
  const best = Object.fromEntries(COLUMNS.map((column) => [column.key, Math.max(...rows.map((row) => Number(row.values[column.key] ?? -Infinity)))]));

  return (
    <section className="panel-card economy-card stats-card">
      <h2>Poredjenje kompanija</h2>
      <p className="muted-text">Tokovi su zbir poslednja 4 zavrsena poteza, ostalo je stanje na kraju poslednjeg poteza. Najbolja vrednost u koloni je istaknuta; klik na zaglavlje sortira.</p>
      <div className="states-table-wrap">
        <table className="states-table economy-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Kompanija</th>
              {COLUMNS.map((column) => (
                <th key={column.key} className="numeric">
                  <button type="button" className={`stats-sort ${sortKey === column.key ? 'active' : ''}`} onClick={() => setSortKey(column.key)}>
                    {column.label}{sortKey === column.key ? ' ▼' : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td>{index + 1}</td>
                <td><span className="economy-state-name"><span className="map-legend-swatch" style={{ background: row.color }} />{row.name}</span></td>
                {COLUMNS.map((column) => {
                  const value = row.values[column.key];
                  const isBest = value !== null && value !== undefined && rows.length > 1 && value === best[column.key] && value > 0;
                  return <td key={column.key} className={`numeric ${isBest ? 'stats-best' : ''}`}>{value === null || value === undefined ? '-' : column.format(value)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default CompanyRankingTable;
