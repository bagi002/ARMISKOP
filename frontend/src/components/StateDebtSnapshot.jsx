import { formatRoundedCurrency } from '../utils/displayNumber';
import { DataTable, EmptyState } from './ui';

const debtColumns = [
  { key: 'creditorStateName', label: 'Poverilac' },
  { key: 'totalDebt', label: 'Iznos duga', render: (creditor) => formatRoundedCurrency(creditor.totalDebt) },
  { key: 'activeCreditCount', label: 'Aktivni krediti', render: (creditor) => Number(creditor.activeCreditCount ?? 0).toLocaleString('sr-RS') }
];

function StateDebtSnapshot({ debtSummary }) {
  const debtRows = debtSummary?.creditors ?? [];
  const hasActiveDebt = Number(debtSummary?.activeCreditCount ?? 0) > 0;

  return (
    <div className="state-debt-snapshot">
      <div className="state-debt-snapshot-header">
        <h3>Zaduzenost drzave</h3>
        <p className="ui-muted">
          Ukupan dug: <strong>{formatRoundedCurrency(debtSummary?.totalDebt ?? 0)}</strong>
        </p>
      </div>

      {!hasActiveDebt ? (
        <EmptyState title="Nema zaduzenja" message="Drzava trenutno nema aktivnih kreditnih zaduzenja." />
      ) : (
        <div className="state-debt-details-wrap">
          <DataTable
            className="state-debt-details-table"
            label="Zaduzenost drzave po poveriocima"
            columns={debtColumns}
            rows={debtRows}
            rowKey={(creditor) => `state-debt-creditor-${debtSummary?.stateId ?? 'state'}-${creditor.creditorStateId ?? creditor.creditorStateName}`}
            emptyTitle="Nema poverilaca"
          />
        </div>
      )}
    </div>
  );
}

export default StateDebtSnapshot;
