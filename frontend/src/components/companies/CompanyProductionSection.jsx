import { LINE_STATE_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';

// Proizvodnja: linije (kapacitet, stanje, trenutni proizvod) i otvoreni nalozi za ugovore i zalihu (REQ-SW-163, REQ-SW-167).
function CompanyProductionSection({ detail }) {
  const { lines, orders, products, timeline } = detail;
  const productName = (productId) => products.find((product) => product.id === productId)?.name ?? `#${productId}`;

  return (
    <div className="companies-section-grid">
      <section className="panel-card companies-wide">
        <h3>Proizvodne linije</h3>
        <table className="procurement-mini-table">
          <thead><tr><th>Linija</th><th>Kategorija</th><th>Stanje</th><th>Kapacitet (bod./pot.)</th><th>Trenutni proizvod</th><th>Bez posla</th><th>Investicija</th></tr></thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id} className={line.state === 'sold' ? 'procurement-row-muted' : ''}>
                <td>#{line.id}</td>
                <td>{categoryLabel(line.category)}</td>
                <td>{LINE_STATE_LABELS[line.state] ?? line.state}{line.state === 'building' && line.readyTurn ? ` do ${formatTurn(line.readyTurn, timeline)}` : ''}</td>
                <td>{formatInteger(line.capacityPoints)}</td>
                <td>{line.currentProductId ? productName(line.currentProductId) : '-'}</td>
                <td>{line.idleTurns > 0 ? `${line.idleTurns} pot.` : '-'}</td>
                <td>{formatMoney(line.investmentValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel-card companies-wide">
        <h3>Otvoreni proizvodni nalozi ({orders.length})</h3>
        {orders.length === 0 ? <p className="muted-text">Nema otvorenih naloga.</p> : (
          <table className="procurement-mini-table">
            <thead><tr><th>Nalog</th><th>Proizvod</th><th>Namena</th><th>Kolicina</th><th>Gotovo</th><th>Rok</th><th>Trosak/kom</th></tr></thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{productName(order.productId)}</td>
                  <td>{order.contractBatchId ? `Ugovor (serija #${order.contractBatchId})` : 'Zaliha'}</td>
                  <td>{formatInteger(order.quantity)}</td>
                  <td>{formatInteger(order.completed)}</td>
                  <td>{order.dueTurn ? formatTurn(order.dueTurn, timeline) : '-'}</td>
                  <td>{formatMoney(order.unitCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export default CompanyProductionSection;
