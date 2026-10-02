import { categoryLabel, formatInteger, formatMoney, formatPercent, formatSignedPercent } from '../../utils/procurementUi';

// Trziste po kategorijama: porudzbine, rast, udjeli kompanija, koncentracija i nestasica (REQ-SW-171).
function MarketCategoryTable({ categories, closedShare = {} }) {
  return (
    <div className="market-table-wrap">
      <table className="market-table">
        <thead>
          <tr>
            <th>Kategorija</th><th>Porudzbine (4 pot.)</th><th>Vrednost</th><th>Rast</th><th>Ponuda</th>
            <th>Prosecna korekcija</th><th>Koncentracija (HHI)</th><th>Zatvoreno UN</th><th>Vodece kompanije</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((stats) => (
            <tr key={stats.category}>
              <td>
                <strong>{categoryLabel(stats.category)}</strong>
                {stats.shortage ? <span className="procurement-badge warning">nema robe na stanju</span> : null}
              </td>
              <td>{formatInteger(stats.ordersLast4)} <span className="muted-text">(pre {formatInteger(stats.ordersPrev4)})</span></td>
              <td>{formatMoney(stats.valueLast4)}</td>
              <td>{formatSignedPercent(stats.growth, 0)}</td>
              <td>{stats.offersCount} proizvoda · {stats.companies} firmi</td>
              <td>{formatSignedPercent(stats.averageAdjustment)}</td>
              <td>{Number(stats.hhi ?? 0).toFixed(2)}</td>
              <td>{formatPercent(closedShare[stats.category] ?? 0, 0)}</td>
              <td>
                {(stats.shares ?? []).slice(0, 3).map((entry) => (
                  <span key={entry.companyId} className="procurement-share-chip">{entry.companyName} {formatPercent(entry.share, 0)}</span>
                ))}
                {(stats.shares ?? []).length === 0 ? <span className="muted-text">bez prodaje</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default MarketCategoryTable;
