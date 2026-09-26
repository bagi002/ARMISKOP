function signed(value, format) {
  if (value === 0) return format(0);
  return `${value > 0 ? '+' : '-'}${format(Math.abs(value))}`;
}

// Tabela uz grafikon: trenutna vrednost i promene za izabrane serije.
function StatisticsSummaryTable({ rows, format, nameLabel }) {
  const sorted = [...rows].sort((left, right) => right.summary.current - left.summary.current);
  return (
    <div className="states-table-wrap">
      <table className="states-table economy-table">
        <thead>
          <tr>
            <th>{nameLabel}</th>
            <th className="numeric">Sada</th>
            <th className="numeric">Od prethodnog poteza</th>
            <th className="numeric">Od prvog snimka</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.id}>
              <td><span className="economy-state-name"><span className="map-legend-swatch" style={{ background: row.color }} />{row.label}</span></td>
              <td className="numeric">{format(row.summary.current)}</td>
              {[row.summary.sincePrevious, row.summary.sinceStart].map((change, index) => (
                <td key={index} className={`numeric ${change > 0 ? 'positive' : ''} ${change < 0 ? 'negative' : ''}`}>
                  {signed(change, format)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default StatisticsSummaryTable;
