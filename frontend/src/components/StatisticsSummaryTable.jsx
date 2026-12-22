import { formatPercent } from '../utils/statisticsOverviewUi';
import { DataTable } from './ui';

function signed(value, format) {
  if (value === 0) return format(0);
  return `${value > 0 ? '+' : '-'}${format(Math.abs(value))}`;
}

function percentOf(change, current) {
  const base = current - change;
  return base > 0 ? formatPercent(change / base) : '';
}

function buildChangeColumn(key, label, format) {
  return {
    key,
    label,
    className: 'numeric',
    cellClassName: (row) => {
      const change = row.summary[key];
      return `${change > 0 ? 'positive' : ''} ${change < 0 ? 'negative' : ''}`.trim() || undefined;
    },
    render: (row) => {
      if (row.missingLabel) return '—';
      const change = row.summary[key];
      return (
        <>
          {signed(change, format)}
          {change !== 0 ? <span className="stats-cell-meta"> {percentOf(change, row.summary.current)}</span> : null}
        </>
      );
    }
  };
}

function buildColumns({ format, nameLabel, total }) {
  return [
    { key: 'rank', label: '#', className: 'numeric', cellClassName: () => 'ui-muted', render: (row) => row.missingLabel ? '—' : row.rank },
    {
      key: 'label',
      label: nameLabel,
      rowHeader: true,
      render: (row) => <span className="economy-state-name"><span className="map-legend-swatch" style={{ background: row.color }} aria-hidden="true" />{row.label}</span>
    },
    { key: 'current', label: 'Sada', className: 'numeric', render: (row) => row.missingLabel ?? format(row.summary.current) },
    {
      key: 'share',
      label: 'Udio među izabranima',
      className: 'numeric',
      render: (row) => (!row.missingLabel && total > 0 ? `${Math.round((Math.max(0, row.summary.current) / total) * 100)}%` : '—')
    },
    buildChangeColumn('sincePrevious', 'Od prethodnog poteza', format),
    buildChangeColumn('sinceStart', 'Od početka perioda', format)
  ];
}

// Tabela uz grafikon: rang, trenutna vrijednost, udio medju izabranima i promjene (apsolutno i u %).
function StatisticsSummaryTable({ rows, format, nameLabel }) {
  const sorted = [...rows]
    .sort((left, right) => Number(Boolean(left.missingLabel)) - Number(Boolean(right.missingLabel)) || right.summary.current - left.summary.current)
    .map((row, index) => ({ ...row, rank: index + 1 }));
  const total = sorted.reduce((sum, row) => sum + (row.missingLabel ? 0 : Math.max(0, row.summary.current)), 0);
  return (
    <DataTable
      className="states-table economy-table stats-summary-table"
      wrapClassName="states-table-wrap"
      label={`Pregled promjena: ${nameLabel}`}
      columns={buildColumns({ format, nameLabel, total })}
      rows={sorted}
      emptyTitle="Nema izabranih serija"
      emptyMessage="Izaberite bar jednu seriju za prikaz."
    />
  );
}

export default StatisticsSummaryTable;
