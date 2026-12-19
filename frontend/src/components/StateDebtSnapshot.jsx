import { formatRoundedCurrency } from '../utils/displayNumber';
import { DataTable, EmptyState } from './ui';

const debtColumns = [
  { key: 'creditorStateName', label: 'Povjerilac' },
  { key: 'totalDebt', label: 'Iznos duga', render: (creditor) => formatRoundedCurrency(creditor.totalDebt) },
  { key: 'activeCreditCount', label: 'Aktivni krediti', render: (creditor) => Number(creditor.activeCreditCount ?? 0).toLocaleString('sr-RS') }
];

function StateDebtSnapshot({ debtSummary }) {
  const debtRows = debtSummary?.creditors ?? [];
  const hasActiveDebt = Number(debtSummary?.activeCreditCount ?? 0) > 0;

  return (
    <div className="state-debt-snapshot">
      <div className="state-debt-snapshot-header">
        <h3>Zaduženost države</h3>
        <p className="ui-muted">
          Ukupan dug: <strong>{formatRoundedCurrency(debtSummary?.totalDebt ?? 0)}</strong>
        </p>
      </div>

      {!hasActiveDebt ? (
        <EmptyState title="Nema zaduženja" message="Država trenutno nema aktivnih kreditnih zaduženja." />
      ) : (
        <div className="state-debt-details-wrap">
          <DataTable
            className="state-debt-details-table"
            label="Zaduženost države po povjeriocima"
            columns={debtColumns}
            rows={debtRows}
            rowKey={(creditor) => `state-debt-creditor-${debtSummary?.stateId ?? 'state'}-${creditor.creditorStateId ?? creditor.creditorStateName}`}
            emptyTitle="Nema povjerilaca"
          />
        </div>
      )}
    </div>
  );
}

export default StateDebtSnapshot;
