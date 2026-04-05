import { formatRoundedCurrency } from '../utils/displayNumber';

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

function StateBudgetTransfersPanel({ transfers, debtSummaries, onDebtStateSelect }) {
  const transferRows = Array.isArray(transfers) ? transfers : [];
  const summaryRows = Array.isArray(debtSummaries) ? debtSummaries : [];
  const statesWithDebtCount = summaryRows.filter((summary) => Number(summary.totalDebt ?? 0) > 0).length;

  return (
    <section className="panel-card states-transfers-card">
      <div className="states-transfers-header">
        <h3>Zaduzenja, transferi i krediti</h3>
        <p className="muted-text">
          Drzave sa aktivnim dugom: <strong>{statesWithDebtCount}</strong>
        </p>
      </div>

      {summaryRows.length === 0 ? (
        <p className="muted-text">Nema drzava za prikaz zaduzenja.</p>
      ) : (
        <>
          <h4 className="states-transfers-subtitle">Pregled zaduzenja po drzavama</h4>
          <div className="states-transfers-table-wrap">
            <table className="states-transfers-table states-debt-summary-table">
              <thead>
                <tr>
                  <th scope="col">Drzava</th>
                  <th scope="col">Ukupan dug</th>
                  <th scope="col">Aktivni krediti</th>
                  <th scope="col">Broj poverilaca</th>
                  <th scope="col">Najveci poverilac</th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((summary) => (
                  <tr key={`debt-summary-${summary.stateId}`}>
                    <td>
                      <button
                        type="button"
                        className="states-debt-state-button"
                        onClick={() => onDebtStateSelect?.(summary.stateId)}
                        disabled={!onDebtStateSelect}
                      >
                        {summary.stateName}
                      </button>
                    </td>
                    <td>{formatMoney(summary.totalDebt)}</td>
                    <td>{Number(summary.activeCreditCount ?? 0).toLocaleString('sr-RS')}</td>
                    <td>{Number(summary.creditorCount ?? 0).toLocaleString('sr-RS')}</td>
                    <td>{resolveDebtLabel(summary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {transferRows.length === 0 ? (
        <p className="muted-text">Nema zabelezenih transfera budzeta.</p>
      ) : (
        <>
          <h4 className="states-transfers-subtitle">Istorija transfera i kredita</h4>
          <div className="states-transfers-table-wrap">
            <table className="states-transfers-table">
              <thead>
                <tr>
                  <th scope="col">Datum</th>
                  <th scope="col">Posiljalac</th>
                  <th scope="col">Primalac</th>
                  <th scope="col">Rezim</th>
                  <th scope="col">Iznos</th>
                  <th scope="col">Kamata</th>
                  <th scope="col">Stanje kredita</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {transferRows.map((transfer) => (
                  <tr key={transfer.id}>
                    <td>{formatTransferDate(transfer.createdAt)}</td>
                    <td>{transfer.fromStateName}</td>
                    <td>{transfer.toStateName}</td>
                    <td>{transfer.mode === 'credit' ? 'Kredit' : 'Bespovratno'}</td>
                    <td>{formatMoney(transfer.principalAmount)}</td>
                    <td>{transfer.mode === 'credit' ? `${Number(transfer.interestPercent ?? 0).toLocaleString('sr-RS')}%` : '-'}</td>
                    <td>{resolveCreditStatusLabel(transfer)}</td>
                    <td>{transfer.status === 'active' ? 'Aktivan' : 'Zatvoren'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

export default StateBudgetTransfersPanel;
