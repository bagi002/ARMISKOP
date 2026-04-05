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

function StateBudgetTransfersPanel({ transfers }) {
  const transferRows = Array.isArray(transfers) ? transfers : [];

  return (
    <section className="panel-card states-transfers-card">
      <div className="states-transfers-header">
        <h3>Transferi budzeta i krediti</h3>
        <p className="muted-text">
          Aktivni krediti: <strong>{transferRows.filter((transfer) => transfer.mode === 'credit' && transfer.status === 'active').length}</strong>
        </p>
      </div>

      {transferRows.length === 0 ? (
        <p className="muted-text">Nema zabelezenih transfera budzeta.</p>
      ) : (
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
      )}
    </section>
  );
}

export default StateBudgetTransfersPanel;
