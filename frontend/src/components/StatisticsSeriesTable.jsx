import { buildSeriesTableRows } from '../utils/statisticsChartUi';
import { resolveSeriesValue } from '../utils/statisticsDeskUi';
import { formatTurnLabel } from '../utils/statisticsUi';
import { DataTable } from './ui';

// Iste serije kao grafikon, potez po potez, za preciznu usporedbu (REQ-SW-1080).
function StatisticsSeriesTable({ turns, lines, formatValue, unit, label, desk = false }) {
  const columns = [
    {
      key: 'turn',
      label: 'Potez',
      rowHeader: true,
      render: (row) => <span className="stats-table-turn">{row.turn.turnNumber} · {formatTurnLabel(row.turn)}</span>
    },
    ...lines.map((line) => ({
      key: String(line.key),
      longText: desk,
      className: desk ? 'ks-series-column' : undefined,
      label: (
        <span className="economy-state-name">
          <span className="map-legend-swatch" style={{ background: line.color }} aria-hidden="true" />
          {line.label}
        </span>
      ),
      numeric: true,
      render: (row) => {
        const value = row.values[line.key];
        return value === undefined || value === null
          ? <span className="ui-muted">{desk ? resolveSeriesValue(line, value, formatValue) : '—'}</span> : formatValue(value);
      }
    }))
  ];
  return (
    <DataTable
      className="states-table economy-table stats-series-table"
      wrapClassName="states-table-wrap"
      label={unit ? `${label} (${unit})` : label}
      caption={unit ? `Jedinica: ${unit}` : undefined}
      columns={columns}
      rows={buildSeriesTableRows(turns, lines)}
      stickyHeader
      emptyTitle="Nema serija"
      emptyMessage="Izaberi bar jednu seriju za prikaz."
    />
  );
}

export default StatisticsSeriesTable;
