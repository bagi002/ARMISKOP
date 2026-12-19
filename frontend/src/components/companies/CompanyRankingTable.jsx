import { useMemo } from 'react';
import { DataTable, GamePanel } from '../ui';
import { formatRoundedCurrency, formatRoundedNumber } from '../../utils/displayNumber';
import { formatPercent, formatUnits, lastValue, sumLast } from '../../utils/industryStatisticsUi';

const COLUMNS = [
  { key: 'cash', label: 'Novac', format: formatRoundedCurrency, read: (series) => lastValue(series, 'cash') },
  { key: 'revenue4', label: 'Prihod (4 pot.)', format: formatRoundedCurrency, read: (series) => sumLast(series, 'revenue') },
  { key: 'netFlow4', label: 'Neto tok (4 pot.)', format: formatRoundedCurrency, read: (series) => sumLast(series, 'netFlow') },
  { key: 'orderValue4', label: 'Ugovoreno (4 pot.)', format: formatRoundedCurrency, read: (series) => sumLast(series, 'orderValue') },
  { key: 'marketShare', label: 'Udio', format: formatPercent, read: (series) => lastValue(series, 'marketShare') },
  { key: 'stockUnits', label: 'Zaliha', format: formatUnits, read: (series) => lastValue(series, 'stockUnits') },
  { key: 'backlogUnits', label: 'Zaostalo', format: formatUnits, read: (series) => lastValue(series, 'backlogUnits') },
  { key: 'openContracts', label: 'Ugovori', format: formatRoundedNumber, read: (series) => lastValue(series, 'openContracts') },
  { key: 'onTimeRate', label: 'Na vrijeme', format: formatPercent, read: (series) => lastValue(series, 'onTimeRate') }
];

// Uporedna tabela kompanija kao DataTable (REQ-SW-182, REQ-SW-589): klik na zaglavlje sortira, najbolja vrijednost
// u koloni je istaknuta zlatnom bojom.
function CompanyRankingTable({ companies }) {
  const rows = useMemo(() => companies.map((company) => ({
    ...company,
    values: Object.fromEntries(COLUMNS.map((column) => [column.key, column.read(company.series)]))
  })), [companies]);
  const columns = useMemo(() => {
    const best = Object.fromEntries(COLUMNS.map((column) => [column.key, Math.max(...rows.map((row) => Number(row.values[column.key] ?? -Infinity)))]));
    return [
      {
        key: 'name', label: 'Kompanija', sortable: true,
        render: (row) => <span className="dossier-cell-name"><span className="map-legend-swatch" style={{ background: row.color }} />{row.name}</span>
      },
      ...COLUMNS.map((column) => ({
        key: column.key,
        label: column.label,
        sortable: true,
        align: 'right',
        sortValue: (row) => row.values[column.key],
        render: (row) => {
          const value = row.values[column.key];
          if (value === null || value === undefined) return '-';
          const isBest = rows.length > 1 && value === best[column.key] && value > 0;
          return <span className={isBest ? 'stats-best' : undefined}>{column.format(value)}</span>;
        }
      }))
    ];
  }, [rows]);

  return (
    <GamePanel eyebrow="Statistika" title="Poređenje kompanija" chamfered={false} className="stats-card">
      <p className="so-note">Tokovi su zbir posljednja 4 završena poteza, ostalo je stanje na kraju posljednjeg poteza. Najbolja vrijednost u koloni je istaknuta; klik na zaglavlje sortira.</p>
      <DataTable columns={columns} rows={rows} initialSort={{ key: 'revenue4', direction: 'desc' }} label="Poređenje kompanija" emptyTitle="Nema kompanija" />
    </GamePanel>
  );
}

export default CompanyRankingTable;
