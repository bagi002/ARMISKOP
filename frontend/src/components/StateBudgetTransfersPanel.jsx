import { formatRoundedCurrency } from '../utils/displayNumber';
import { DataTable, EmptyState } from './ui';

function formatMoney(value) {
  return formatRoundedCurrency(value);
}

function formatTransferDate(value) {
  if (!value) {
    return '-';
  }

  const dateValue = new Date(value);

  if (Number.isNaN(dateValue.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat('sr-RS', { dateStyle: 'short', timeStyle: 'short' }).format(dateValue);
}

function resolveCreditStatusLabel(transfer) {
  if (transfer.mode !== 'credit') {
    return 'N/A';
  }

  const paidInstallments = Number(transfer.paidInstallments ?? 0);
  const installmentCount = Number(transfer.installmentCount ?? 0);
  const remainingAmount = Number(transfer.remainingAmount ?? 0);

  return `Rate ${paidInstallments}/${installmentCount}, ostatak ${formatMoney(remainingAmount)}`;
}

function resolveDebtLabel(summary) {
  if (summary.activeCreditCount <= 0) {
    return 'Nema aktivnog duga';
  }

  if (summary.creditorCount === 1) {
    return summary.topCreditorName ?? '-';
  }

  return `${summary.topCreditorName ?? '-'} + ${summary.creditorCount - 1} drugih`;
}

const transferColumns = [
  { key: 'createdAt', label: 'Datum', render: (transfer) => formatTransferDate(transfer.createdAt) },
  { key: 'fromStateName', label: 'Pošiljalac' },
  { key: 'toStateName', label: 'Primalac' },
  { key: 'mode', label: 'Režim', render: (transfer) => (transfer.mode === 'credit' ? 'Kredit' : 'Bespovratno') },
  { key: 'principalAmount', label: 'Iznos', render: (transfer) => formatMoney(transfer.principalAmount) },
  {
    key: 'interestPercent',
    label: 'Kamata',
    render: (transfer) => (transfer.mode === 'credit' ? `${Number(transfer.interestPercent ?? 0).toLocaleString('sr-RS')}%` : '-')
  },
  { key: 'creditStatus', label: 'Stanje kredita', render: resolveCreditStatusLabel },
  { key: 'status', label: 'Status', render: (transfer) => (transfer.status === 'active' ? 'Aktivan' : 'Zatvoren') }
];

function buildSummaryColumns(onDebtStateSelect) {
  return [
    {
      key: 'stateName',
      label: 'Država',
      render: (summary) => (
        <button
          type="button"
          className="states-debt-state-button"
          onClick={() => onDebtStateSelect?.(summary.stateId)}
          disabled={!onDebtStateSelect}
        >
          {summary.stateName}
        </button>
      )
    },
    { key: 'totalDebt', label: 'Ukupan dug', render: (summary) => formatMoney(summary.totalDebt) },
    { key: 'activeCreditCount', label: 'Aktivni krediti', render: (summary) => Number(summary.activeCreditCount ?? 0).toLocaleString('sr-RS') },
    { key: 'creditorCount', label: 'Broj povjerilaca', render: (summary) => Number(summary.creditorCount ?? 0).toLocaleString('sr-RS') },
    { key: 'topCreditorName', label: 'Najveći povjerilac', render: resolveDebtLabel }
  ];
}

function StateBudgetTransfersPanel({ transfers, debtSummaries, onDebtStateSelect }) {
  const transferRows = Array.isArray(transfers) ? transfers : [];
  const summaryRows = Array.isArray(debtSummaries) ? debtSummaries : [];
  const statesWithDebtCount = summaryRows.filter((summary) => Number(summary.totalDebt ?? 0) > 0).length;

  return (
    <section className="panel-card states-transfers-card">
      <div className="states-transfers-header">
        <h3>Zaduženja, transferi i krediti</h3>
        <p className="ui-muted">
          Države sa aktivnim dugom: <strong>{statesWithDebtCount}</strong>
        </p>
      </div>

      {summaryRows.length === 0 ? (
        <EmptyState title="Nema država" message="Nema država za prikaz zaduženja." />
      ) : (
        <>
          <h4 className="states-transfers-subtitle">Pregled zaduženja po državama</h4>
          <DataTable
            className="states-transfers-table states-debt-summary-table"
            wrapClassName="states-transfers-table-wrap"
            label="Pregled zaduženja po državama"
            columns={buildSummaryColumns(onDebtStateSelect)}
            rows={summaryRows}
            rowKey="stateId"
          />
        </>
      )}

      {transferRows.length === 0 ? (
        <EmptyState title="Nema transfera" message="Nema zabilježenih transfera budžeta." />
      ) : (
        <>
          <h4 className="states-transfers-subtitle">Istorija transfera i kredita</h4>
          <DataTable
            className="states-transfers-table"
            wrapClassName="states-transfers-table-wrap"
            label="Istorija transfera i kredita"
            columns={transferColumns}
            rows={transferRows}
          />
        </>
      )}
    </section>
  );
}

export default StateBudgetTransfersPanel;
