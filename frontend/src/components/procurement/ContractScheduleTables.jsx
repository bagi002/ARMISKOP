import { BATCH_STATUS_LABELS, INSTALLMENT_STATUS_LABELS, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';

// Serije isporuke i rate ugovora (REQ-SW-163, REQ-SW-164).
function ContractScheduleTables({ contract, timeline }) {
  return (
    <div className="procurement-schedule-grid">
      <table className="procurement-mini-table">
        <thead><tr><th>Serija</th><th>Rok</th><th>Kom</th><th>Spremno</th><th>Status</th><th>Kasni</th><th>Penal</th></tr></thead>
        <tbody>
          {contract.batches.map((batch) => (
            <tr key={batch.id}>
              <td>{batch.seq}{batch.fromStock ? ' (stanje)' : ''}</td>
              <td>{formatTurn(batch.dueTurn, timeline)}</td>
              <td>{formatInteger(batch.quantity)}</td>
              <td>{formatInteger(batch.readyQuantity)}</td>
              <td>{BATCH_STATUS_LABELS[batch.status] ?? batch.status}{batch.deliveredTurn ? ` ${formatTurn(batch.deliveredTurn, timeline)}` : ''}</td>
              <td>{batch.lateTurns > 0 ? `${batch.lateTurns} pot.` : '-'}</td>
              <td>{batch.penaltyPaid > 0 ? formatMoney(batch.penaltyPaid) : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="procurement-mini-table">
        <thead><tr><th>Rata</th><th>Dospeva</th><th>Iznos</th><th>Status</th></tr></thead>
        <tbody>
          {contract.installments.length === 0 ? (
            <tr><td colSpan={4} className="muted-text">Placeno u celosti pri potpisu.</td></tr>
          ) : contract.installments.map((installment) => (
            <tr key={installment.id}>
              <td>{installment.seq}</td>
              <td>{formatTurn(installment.dueTurn, timeline)}</td>
              <td>{formatMoney(installment.amount)}</td>
              <td>{INSTALLMENT_STATUS_LABELS[installment.status] ?? installment.status}{installment.paidTurn ? ` ${formatTurn(installment.paidTurn, timeline)}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ContractScheduleTables;
