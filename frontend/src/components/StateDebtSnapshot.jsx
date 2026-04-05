import { formatRoundedCurrency } from '../utils/displayNumber';

function StateDebtSnapshot({ debtSummary }) {
  const debtRows = debtSummary?.creditors ?? [];
  const hasActiveDebt = Number(debtSummary?.activeCreditCount ?? 0) > 0;

  return (
    <div className="state-debt-snapshot">
      <div className="state-debt-snapshot-header">
        <h3>Zaduzenost drzave</h3>
        <p className="muted-text">
          Ukupan dug: <strong>{formatRoundedCurrency(debtSummary?.totalDebt ?? 0)}</strong>
        </p>
      </div>

      {!hasActiveDebt ? (
        <p className="muted-text">Drzava trenutno nema aktivnih kreditnih zaduzenja.</p>
      ) : (
        <div className="state-debt-details-wrap">
          <table className="state-debt-details-table">
            <thead>
              <tr>
                <th scope="col">Poverilac</th>
                <th scope="col">Iznos duga</th>
                <th scope="col">Aktivni krediti</th>
              </tr>
            </thead>
            <tbody>
              {debtRows.map((creditor) => (
                <tr key={`state-debt-creditor-${debtSummary?.stateId ?? 'state'}-${creditor.creditorStateId ?? creditor.creditorStateName}`}>
                  <td>{creditor.creditorStateName}</td>
                  <td>{formatRoundedCurrency(creditor.totalDebt)}</td>
                  <td>{Number(creditor.activeCreditCount ?? 0).toLocaleString('sr-RS')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default StateDebtSnapshot;
