import { LINE_STATE_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import { DataTable, GamePanel } from '../ui';

// Proizvodnja: linije (kapacitet, stanje, trenutni proizvod) i otvoreni nalozi za ugovore i zalihu (REQ-SW-163, REQ-SW-167, REQ-SW-633).
function CompanyProductionSection({ detail }) {
  const { lines, orders, products, timeline } = detail;
  const productName = (productId) => products.find((product) => product.id === productId)?.name ?? `#${productId}`;

  const lineColumns = [
    { key: 'id', label: 'Linija', render: (line) => `#${line.id}` },
    { key: 'category', label: 'Kategorija', render: (line) => categoryLabel(line.category) },
    {
      key: 'state', label: 'Stanje',
      render: (line) => `${LINE_STATE_LABELS[line.state] ?? line.state}${line.state === 'building' && line.readyTurn ? ` do ${formatTurn(line.readyTurn, timeline)}` : ''}`
    },
    { key: 'capacityPoints', label: 'Kapacitet (bod./pot.)', render: (line) => formatInteger(line.capacityPoints) },
    { key: 'currentProductId', label: 'Trenutni proizvod', render: (line) => (line.currentProductId ? productName(line.currentProductId) : '-') },
    { key: 'idleTurns', label: 'Bez posla', render: (line) => (line.idleTurns > 0 ? `${line.idleTurns} pot.` : '-') },
    { key: 'investmentValue', label: 'Investicija', render: (line) => formatMoney(line.investmentValue) }
  ];
  const orderColumns = [
    { key: 'id', label: 'Nalog', render: (order) => `#${order.id}` },
    { key: 'productId', label: 'Proizvod', render: (order) => productName(order.productId) },
    { key: 'purpose', label: 'Namena', render: (order) => (order.contractBatchId ? `Ugovor (serija #${order.contractBatchId})` : 'Zaliha') },
    { key: 'quantity', label: 'Kolicina', render: (order) => formatInteger(order.quantity) },
    { key: 'completed', label: 'Gotovo', render: (order) => formatInteger(order.completed) },
    { key: 'dueTurn', label: 'Rok', render: (order) => (order.dueTurn ? formatTurn(order.dueTurn, timeline) : '-') },
    { key: 'unitCost', label: 'Trosak/kom', render: (order) => formatMoney(order.unitCost) }
  ];

  return (
    <div className="companies-section-grid">
      <GamePanel eyebrow="Proizvodnja" title="Proizvodne linije" chamfered={false} className="companies-wide">
        <DataTable columns={lineColumns} rows={lines} label="Proizvodne linije" emptyTitle="Nema linija"
          rowClassName={(line) => (line.state === 'sold' ? 'procurement-row-muted' : undefined)} />
      </GamePanel>
      <GamePanel eyebrow="Proizvodnja" title={`Otvoreni proizvodni nalozi (${orders.length})`} chamfered={false} className="companies-wide">
        <DataTable columns={orderColumns} rows={orders} label="Otvoreni proizvodni nalozi" emptyTitle="Nema otvorenih naloga" />
      </GamePanel>
    </div>
  );
}

export default CompanyProductionSection;
