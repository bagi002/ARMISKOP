import { formatEur, formatPercent } from '../../utils/cityEconomyUi';
import { DEBT_KIND_LABELS, DEBT_STATUS_LABELS } from '../../utils/stateFinanceUi';

const REPAYABLE_KINDS = new Set(['imf', 'state_credit']);

// Tabela kredita i obaveza na rate (REQ-SW-264); 1 rata = 1 potez. Sa onRepay kolona prijevremene otplate (REQ-SW-429).
function StateDebtTable({ rows, counterpartLabel, onRepay = null, busyKey = '' }) {
  return (
    <div className="state-debt-table-wrap">
      <table className="state-debt-table">
        <thead>
          <tr>
            <th>{counterpartLabel}</th>
            <th>Vrsta</th>
            <th>Glavnica</th>
            <th>Kamata</th>
            <th>Rata / potez</th>
            <th>Rate</th>
            <th>Preostali dug</th>
            <th>Status</th>
            {onRepay ? <th aria-label="Akcija" /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = `${row.kind}-${row.id}`;
            const repayable = onRepay && row.status === 'active' && REPAYABLE_KINDS.has(row.kind);
            return (
              <tr key={key} className={row.status === 'active' ? '' : 'is-inactive'}>
                <td>
                  {row.counterpartName ?? row.lenderName}
                  {row.resolutionNumber ? <small> rez. {row.resolutionNumber}</small> : null}
                </td>
                <td>{DEBT_KIND_LABELS[row.kind] ?? row.kind}</td>
                <td>{formatEur(row.principalAmount)}</td>
                <td>{row.kind === 'reparation' ? '-' : formatPercent(row.interestPercent, 1)}</td>
                <td><strong>{formatEur(row.installmentAmount)}</strong></td>
                <td>
                  {row.paidInstallments}/{row.installmentCount}
                  {row.remainingInstallments > 0 ? <small> (jos {row.remainingInstallments})</small> : null}
                </td>
                <td>{formatEur(row.remainingAmount)}</td>
                <td><span className={`state-debt-status is-${row.status}`}>{DEBT_STATUS_LABELS[row.status] ?? row.status}</span></td>
                {onRepay ? (
                  <td>
                    {repayable ? (
                      <button type="button" className="button ghost" disabled={Boolean(busyKey)} onClick={() => onRepay(row)}>
                        {busyKey === key ? 'Otplata...' : 'Prijevremena otplata'}
                      </button>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default StateDebtTable;
