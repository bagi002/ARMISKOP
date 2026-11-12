import { categoryLabel, formatMoney, formatStats } from '../../utils/procurementUi';
import { formatListedDate, formatMarketDuration, formatWithdrawnDate, resolveKnownWithdrawnTurn } from '../../utils/productLifecycleUi';

// Odvojena tabela povucenog naoruzanja kompanija (REQ-SW-222).
function WithdrawnProductsTable({ products, timeline, showCompany = true }) {
  if (products.length === 0) return <p className="muted-text">Nijedno naoruzanje jos nije povuceno sa trzista.</p>;

  return (
    <div className="market-table-wrap">
      <table className="market-table withdrawn-products-table">
        <thead>
          <tr>
            <th>Proizvod</th>
            {showCompany ? <th>Kompanija</th> : null}
            <th>Kategorija</th>
            <th>ATK / DEF / HP</th>
            <th>Postavljeno na market</th>
            <th>Povuceno</th>
            <th>Na trzistu</th>
            <th>Bazna vrednost</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td><strong>{product.name}</strong></td>
              {showCompany ? <td>{product.companyName}</td> : null}
              <td>{categoryLabel(product.category)}</td>
              <td>{formatStats(product)}</td>
              <td>{formatListedDate(product, timeline)}</td>
              <td className={resolveKnownWithdrawnTurn(product) === null ? 'muted-text' : ''}>
                {formatWithdrawnDate(product, timeline)}
              </td>
              <td>{formatMarketDuration(product, timeline)}</td>
              <td>{formatMoney(product.baseValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default WithdrawnProductsTable;
