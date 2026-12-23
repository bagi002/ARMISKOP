import { formatEur, formatPercent } from '../../utils/cityEconomyUi';
import { DEBT_KIND_LABELS, DEBT_STATUS_LABELS } from '../../utils/stateFinanceUi';
import { DataTable, GameButton } from '../ui';

const REPAYABLE_KINDS = new Set(['imf', 'state_credit']);
const rowKeyOf = (row) => `${row.kind}-${row.id}`;

function buildColumns({ counterpartLabel, onRepay, busyKey }) {
  const columns = [
    {
      key: 'counterpart',
      label: counterpartLabel,
      render: (row) => (
        <>
          {row.counterpartName ?? row.lenderName}
          {row.resolutionNumber ? <small> rez. {row.resolutionNumber}</small> : null}
        </>
      )
    },
    { key: 'kind', label: 'Vrsta', render: (row) => DEBT_KIND_LABELS[row.kind] ?? row.kind },
    { key: 'principalAmount', label: 'Glavnica', render: (row) => formatEur(row.principalAmount) },
    { key: 'interestPercent', label: 'Kamata', render: (row) => (row.kind === 'reparation' ? '-' : formatPercent(row.interestPercent, 1)) },
    { key: 'installmentAmount', label: 'Rata / potez', render: (row) => <strong>{formatEur(row.installmentAmount)}</strong> },
    {
      key: 'installments',
      label: 'Rate',
      render: (row) => (
        <>
          {row.paidInstallments}/{row.installmentCount}
          {row.remainingInstallments > 0 ? <small> (još {row.remainingInstallments})</small> : null}
        </>
      )
    },
    { key: 'remainingAmount', label: 'Preostali dug', render: (row) => formatEur(row.remainingAmount) },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <span className={`state-debt-status is-${row.status}`}>{DEBT_STATUS_LABELS[row.status] ?? row.status}</span>
    }
  ];
  if (!onRepay) return columns;
  return [...columns, {
    key: 'action',
    label: '',
    title: 'Akcija',
    render: (row) => (row.status === 'active' && REPAYABLE_KINDS.has(row.kind) ? (
      <GameButton variant="ghost" disabled={Boolean(busyKey)} onClick={() => onRepay(row)}>
        {busyKey === rowKeyOf(row) ? 'Otplata...' : 'Prijevremena otplata'}
      </GameButton>
    ) : null)
  }];
}

// Tabela kredita i obaveza na rate (REQ-SW-264); 1 rata = 1 potez. Sa onRepay kolona prijevremene otplate (REQ-SW-429).
function StateDebtTable({ rows, counterpartLabel, onRepay = null, busyKey = '' }) {
  return (
    <DataTable
      className="state-debt-table"
      wrapClassName="state-debt-table-wrap"
      label={`Krediti i obaveze: ${counterpartLabel}`}
      columns={buildColumns({ counterpartLabel, onRepay, busyKey })}
      rows={rows}
      rowKey={rowKeyOf}
      rowClassName={(row) => (row.status === 'active' ? undefined : 'is-inactive')}
      emptyTitle="Nema kredita"
      emptyMessage="Nema evidentiranih kredita ni obaveza."
    />
  );
}

export { REPAYABLE_KINDS };
export default StateDebtTable;
