import { formatPercent } from '../../utils/statisticsOverviewUi';
import { DataTable } from '../ui';

function ValueContent({ entry, format, lowerIsBetter = false }) {
  if (!entry) return '—';
  const better = lowerIsBetter ? entry.change < 0 : entry.change > 0;
  const tone = entry.change === 0 ? 'ui-muted' : better ? 'positive' : 'negative';
  return (
    <>
      <span className="stats-cell-value">{format(entry.current)}</span>
      <span className="stats-cell-meta">
        <span className="stats-rank">#{entry.rank}</span>
        {entry.change !== 0 ? <span className={tone}>{formatPercent(entry.changePct) || (entry.change > 0 ? '▲' : '▼')}</span> : null}
      </span>
    </>
  );
}

function buildColumns(metrics) {
  return [
    {
      key: 'name',
      label: 'Država',
      sortable: true,
      rowHeader: true,
      render: (row) => (
        <span className="economy-state-name">
          <span className="map-legend-swatch" style={{ background: row.color }} aria-hidden="true" />
          {row.label}
          {row.isConfederation ? <span className="ui-muted"> (konfederacija)</span> : null}
        </span>
      )
    },
    ...metrics.map((metric) => ({
      key: metric.key,
      label: metric.label,
      sortable: true,
      className: 'numeric',
      cellClassName: (row) => (row.values[metric.key] ? undefined : 'ui-muted'),
      render: (row) => <ValueContent entry={row.values[metric.key]} format={metric.format} lowerIsBetter={metric.lowerIsBetter} />
    }))
  ];
}

// Rang lista drzava: svi pokazatelji u jednoj tabeli, sortiranje klikom na zaglavlje (REQ-SW-500).
function StatisticsOverviewTable({ rows, metrics, sort, onSort, onOpenState }) {
  return (
    <DataTable
      className="states-table economy-table stats-overview-table"
      wrapClassName="states-table-wrap"
      label="Rang lista država"
      columns={buildColumns(metrics)}
      rows={rows}
      rowClassName={() => 'stats-overview-row'}
      sort={sort}
      onSortChange={onSort}
      onSelect={(row) => onOpenState(row.id, sort.key === 'name' ? null : sort.key)}
      emptyTitle="Nema država"
      emptyMessage="Nema država za prikaz statistike."
    />
  );
}

export default StatisticsOverviewTable;
