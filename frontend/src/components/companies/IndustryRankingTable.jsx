import { Link } from 'react-router-dom';
import { categoryLabel, formatMoney, formatPercent } from '../../utils/procurementUi';
import { DataTable, GamePanel } from '../ui';
import CompanyStatusChip from './CompanyStatusChip';

// Rang lista kompanija u pregledu industrije (REQ-SW-633): DataTable sa sortiranjem po svakoj koloni.
function buildColumns(simulationId) {
  const money = (read) => ({ align: 'right', sortable: true, sortValue: read, render: (row) => formatMoney(read(row)) });
  return [
    {
      key: 'name', label: 'Kompanija', sortable: true,
      render: (row) => <Link to={`/simulations/${simulationId}/companies/${row.id}/overview`}>{row.name}</Link>
    },
    { key: 'specialty', label: 'Specijalnost', render: (row) => categoryLabel(row.primaryCategory) },
    { key: 'status', label: 'Status', render: (row) => <CompanyStatusChip status={row.status} /> },
    { key: 'capacity', label: 'Kapacitet', align: 'right', sortable: true, sortValue: (row) => row.capacityPoints ?? 0, render: (row) => `${Math.round(row.capacityPoints ?? 0)} bod./pot.` },
    { key: 'cash', label: 'Novac', ...money((row) => row.cash) },
    { key: 'revenue4', label: 'Prihod · 4 poteza', ...money((row) => row.finance.revenue4) },
    { key: 'profit4', label: 'Dobit · 4 poteza', ...money((row) => row.finance.operatingProfit4) },
    { key: 'goalScore', label: 'Ciljevi', align: 'right', sortable: true, sortValue: (row) => row.goalScore ?? 0, render: (row) => formatPercent(row.goalScore, 0) }
  ];
}

function IndustryRankingTable({ simulationId, companies }) {
  return (
    <GamePanel eyebrow="Industrija" title="Rang lista kompanija" chamfered={false}>
      <DataTable
        columns={buildColumns(simulationId)}
        rows={companies}
        initialSort={{ key: 'revenue4', direction: 'desc' }}
        label="Rang lista kompanija"
        emptyTitle="Nema kompanija"
      />
    </GamePanel>
  );
}

export default IndustryRankingTable;
