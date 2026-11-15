import { formatPercent } from '../utils/statisticsOverviewUi';

function signed(value, format) {
  if (value === 0) return format(0);
  return `${value > 0 ? '+' : '-'}${format(Math.abs(value))}`;
}

function percentOf(change, current) {
  const base = current - change;
  return base > 0 ? formatPercent(change / base) : '';
}

// Tabela uz grafikon: rang, trenutna vrijednost, udio medju izabranima i promjene (apsolutno i u %).
function StatisticsSummaryTable({ rows, format, nameLabel }) {
  const sorted = [...rows].sort((left, right) => right.summary.current - left.summary.current);
  const total = sorted.reduce((sum, row) => sum + Math.max(0, row.summary.current), 0);
  return (
    <div className="states-table-wrap">
      <table className="states-table economy-table">
        <thead>
          <tr>
            <th className="numeric">#</th>
            <th>{nameLabel}</th>
            <th className="numeric">Sada</th>
            <th className="numeric">Udio medju izabranima</th>
            <th className="numeric">Od prethodnog poteza</th>
            <th className="numeric">Od pocetka perioda</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, index) => (
            <tr key={row.id}>
              <td className="numeric muted-text">{index + 1}</td>
              <td><span className="economy-state-name"><span className="map-legend-swatch" style={{ background: row.color }} />{row.label}</span></td>
              <td className="numeric">{format(row.summary.current)}</td>
              <td className="numeric">{total > 0 ? `${Math.round((Math.max(0, row.summary.current) / total) * 100)}%` : '—'}</td>
              {[row.summary.sincePrevious, row.summary.sinceStart].map((change, column) => (
                <td key={column} className={`numeric ${change > 0 ? 'positive' : ''} ${change < 0 ? 'negative' : ''}`}>
                  {signed(change, format)}
                  {change !== 0 ? <span className="stats-cell-meta"> {percentOf(change, row.summary.current)}</span> : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default StatisticsSummaryTable;
