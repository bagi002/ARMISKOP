import { Chip } from '../ui';

function CashTable({ cash }) {
  return (
    <div className="tr-cash-table" tabIndex={0} role="region" aria-label="Stavke obračuna">
      <table>
        <thead><tr><th scope="col">Stavka</th><th scope="col">Najavljeno</th><th scope="col">Stvarno</th></tr></thead>
        <tbody>
          {cash.rows.map((row) => (
            <tr key={row.key} className={row.isDifferent ? 'is-different' : undefined}>
              <th scope="row">{row.label}</th>
              <td>{row.announced}</td>
              <td className={`tr-change is-${row.tone}`}>{row.amount}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row" colSpan={2}>Ukupna promjena</th><td>{cash.total}</td></tr></tfoot>
      </table>
    </div>
  );
}

// Kasa u izvještaju poteza (REQ-SW-1382): najava i ishod jedan pored drugog, pa stavke čiji je zbir jednak promjeni.
function ReportCash({ view }) {
  const { cash, spent, gone } = view;
  return (
    <section className="tr-plate tr-cash" aria-label="Kasa">
      <h3>Kasa</h3>
      {gone.map((name) => <p key={name} className="tr-gone"><Chip tone="red">Ugašena</Chip> {name} više nije samostalna država.</p>)}
      {cash ? (
        <>
          <dl className="tr-balance">
            <div><dt>Stvarno stanje</dt><dd>{cash.after}</dd><dd className={`tr-change is-${cash.tone}`}>{cash.change}</dd></div>
            {cash.announced ? <div><dt>Najavljeno je bilo</dt><dd>{cash.announced}</dd><dd>{cash.verdict}</dd></div> : null}
          </dl>
          {cash.rows.length ? <CashTable cash={cash} /> : <p className="tr-empty">U ovom obračunu nije bilo prihoda ni rashoda.</p>}
        </>
      ) : null}
      {spent.length ? (
        <div className="tr-spent">
          <h4>Uloženo prije obračuna</h4>
          <ul>{spent.map((row) => <li key={row.key}><span>{row.label}</span><span>{row.amount} EUR</span></li>)}</ul>
        </div>
      ) : null}
    </section>
  );
}

export default ReportCash;
