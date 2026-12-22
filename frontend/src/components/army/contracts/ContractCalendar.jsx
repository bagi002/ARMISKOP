import { formatInteger, formatMoney, formatTurnDate, formatTurnDistance } from '../../../utils/procurementUi';

// Naredni potezi (REQ-SW-1372): šta stiže i koliko se plaća, po potezu; naziv isporuke otvara njen ugovor.
function ContractCalendar({ calendar, timeline, onOpen }) {
  const { turns, later } = calendar;
  const hasLater = later.amount > 0 || later.units > 0;
  return (
    <section className="ks-panel ks-contract-calendar" aria-labelledby="nabavke-kalendar">
      <header><h2 id="nabavke-kalendar">Naredni potezi</h2></header>
      <table className="ks-formation-supply">
        <thead><tr><th scope="col">Potez</th><th scope="col">Isporuke</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          {turns.map((entry) => (
            <tr key={entry.turn} className={entry.amount || entry.deliveries.length ? undefined : 'is-empty'}>
              <th scope="row">{formatTurnDistance(entry.turn, timeline)}<small>{formatTurnDate(entry.turn, timeline)}</small></th>
              <td>
                {entry.deliveries.length ? entry.deliveries.map((delivery) => (
                  <button key={delivery.contractId} type="button" className="ks-formation-pick" onClick={() => onOpen(delivery.contractId)}>
                    {formatInteger(delivery.quantity)} × {delivery.productName}{delivery.isLate ? <span className="ks-tone-bad"> kasni</span> : null}
                  </button>
                )) : '–'}
              </td>
              <td>{entry.amount > 0 ? formatMoney(entry.amount) : '–'}</td>
            </tr>
          ))}
          {hasLater ? <tr><th scope="row">kasnije</th><td>{later.units > 0 ? `${formatInteger(later.units)} kom` : '–'}</td><td>{later.amount > 0 ? formatMoney(later.amount) : '–'}</td></tr> : null}
        </tbody>
      </table>
    </section>
  );
}

export default ContractCalendar;
