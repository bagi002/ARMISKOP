import { formatRoundedNumber } from '../../../utils/displayNumber';

// Ima, treba, fali, Rezerva i naručeno po vrsti naoružanja (REQ-SW-1361, REQ-SW-1370); naziv vrste otvara njeno naoružanje.
function SupplyTable({ rows, incoming = null, onOpenCategory = null }) {
  const visible = rows.filter((row) => row.maximum > 0 || row.current > 0);
  if (!visible.length) return <p className="ui-muted">Nema jedinica sa formacijskom tablicom.</p>;
  return (
    <table className="ks-formation-supply">
      <thead>
        <tr>
          <th scope="col">Vrsta</th><th scope="col">Ima</th><th scope="col">Treba</th><th scope="col">Fali</th><th scope="col" title="Komada u Rezervi vojske">Rezerva</th>
          {incoming ? <th scope="col" title="Komada iz otvorenih ugovora koji još nisu stigli">Naručeno</th> : null}
        </tr>
      </thead>
      <tbody>
        {visible.map((row) => (
          <tr key={row.value}>
            <th scope="row">{onOpenCategory ? <button type="button" className="ks-formation-pick" title={`Otvori naoružanje: ${row.label}`} onClick={() => onOpenCategory(row.label)}>{row.label}</button> : row.label}</th>
            <td>{formatRoundedNumber(row.current)}</td>
            <td>{formatRoundedNumber(row.maximum)}</td>
            <td className={row.missing > 0 ? 'is-short' : undefined}>{formatRoundedNumber(row.missing)}</td>
            <td>{formatRoundedNumber(row.reserve)}</td>
            {incoming ? <td>{formatRoundedNumber(incoming[row.key] ?? 0)}</td> : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default SupplyTable;
