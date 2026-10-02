import { POSITION_LABELS, categoryLabel, formatMoney, formatStats } from '../../utils/procurementUi';
import SimulationMarketWithdrawnTable from '../SimulationMarketWithdrawnTable';

// Kartica „Arhiva“: arhivirani proizvodi kompanija i stari katalog marketa pre reforme (REQ-SW-160).
function MarketArchiveTab({ archived, legacyWeapons }) {
  return (
    <>
      <section className="panel-card">
        <h2>Arhivirani proizvodi kompanija</h2>
        {archived.length === 0 ? <p className="muted-text">Nijedan proizvod jos nije arhiviran.</p> : (
          <div className="market-table-wrap">
            <table className="market-table">
              <thead><tr><th>Proizvod</th><th>Kompanija</th><th>Kategorija</th><th>ATK / DEF / HP</th><th>Pozicija</th><th>Bazna vrednost</th></tr></thead>
              <tbody>
                {archived.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{product.companyName}</td>
                    <td>{categoryLabel(product.category)}</td>
                    <td>{formatStats(product)}</td>
                    <td>{POSITION_LABELS[product.position] ?? product.position}</td>
                    <td>{formatMoney(product.baseValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel-card market-history-card">
        <div className="market-history-header">
          <h2>Stari katalog marketa (pre kompanija)</h2>
          <p className="muted-text">Ukupno: {legacyWeapons.length}</p>
        </div>
        <SimulationMarketWithdrawnTable weapons={legacyWeapons} />
      </section>
    </>
  );
}

export default MarketArchiveTab;
