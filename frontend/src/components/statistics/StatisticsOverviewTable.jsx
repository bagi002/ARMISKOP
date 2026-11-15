import { formatPercent } from '../../utils/statisticsOverviewUi';

function SortHeader({ label, columnKey, sort, onSort, numeric = true }) {
  const active = sort.key === columnKey;
  const arrow = active ? (sort.direction === 'desc' ? ' ▼' : ' ▲') : '';
  return (
    <th className={numeric ? 'numeric' : ''} aria-sort={active ? (sort.direction === 'desc' ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className={`stats-sort ${active ? 'active' : ''}`} onClick={() => onSort(columnKey)}>{label}{arrow}</button>
    </th>
  );
}

function ValueCell({ entry, format, lowerIsBetter = false }) {
  if (!entry) return <td className="numeric muted-text">—</td>;
  const better = lowerIsBetter ? entry.change < 0 : entry.change > 0;
  const tone = entry.change === 0 ? 'muted-text' : better ? 'positive' : 'negative';
  return (
    <td className="numeric">
      <span className="stats-cell-value">{format(entry.current)}</span>
      <span className="stats-cell-meta">
        <span className="stats-rank">#{entry.rank}</span>
        {entry.change !== 0 ? <span className={tone}>{formatPercent(entry.changePct) || (entry.change > 0 ? '▲' : '▼')}</span> : null}
      </span>
    </td>
  );
}

// Rang lista drzava: svi pokazatelji u jednoj tabeli, sortiranje klikom na zaglavlje (REQ-SW-500).
function StatisticsOverviewTable({ rows, metrics, sort, onSort, onOpenState }) {
  return (
    <div className="states-table-wrap">
      <table className="states-table economy-table stats-overview-table">
        <thead>
          <tr>
            <SortHeader label="Drzava" columnKey="name" sort={sort} onSort={onSort} numeric={false} />
            {metrics.map((metric) => <SortHeader key={metric.key} label={metric.label} columnKey={metric.key} sort={sort} onSort={onSort} />)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="stats-overview-row" onClick={() => onOpenState(row.id, sort.key === 'name' ? null : sort.key)}>
              <td>
                <span className="economy-state-name">
                  <span className="map-legend-swatch" style={{ background: row.color }} />
                  {row.label}
                  {row.isConfederation ? <span className="muted-text"> (konfederacija)</span> : null}
                </span>
              </td>
              {metrics.map((metric) => (
                <ValueCell key={metric.key} entry={row.values[metric.key]} format={metric.format} lowerIsBetter={metric.lowerIsBetter} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default StatisticsOverviewTable;
