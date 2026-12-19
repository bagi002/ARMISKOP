import { LINE_STATE_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import { Chip, DataTable, GamePanel } from '../ui';

// Proizvodnja: linije (kapacitet, stanje, trenutni proizvod) i otvoreni nalozi za ugovore i zalihu (REQ-SW-163, REQ-SW-167, REQ-SW-633).
function CompanyProductionSection({ detail }) {
  const { lines, orders, products, timeline } = detail;
  const productName = (productId) => products.find((product) => product.id === productId)?.name ?? `#${productId}`;

  const stateTone = { active: 'green', building: 'gold', idle: 'neutral', mothballed: 'neutral', sold: 'neutral' };
  const lineColumns = [
    { key: 'id', label: 'Linija', render: (line) => `#${line.id}` },
    { key: 'category', label: 'Kategorija', render: (line) => categoryLabel(line.category) },
    {
      key: 'state', label: 'Stanje',
      render: (line) => (
        <span className="dossier-cell-name">
          <Chip tone={stateTone[line.state]}>{LINE_STATE_LABELS[line.state] ?? line.state}</Chip>
          {line.state === 'building' && line.readyTurn ? <span>Do {formatTurn(line.readyTurn, timeline)}</span> : null}
        </span>
      )
    },
    { key: 'capacityPoints', label: 'Kapacitet (bod./pot.)', render: (line) => formatInteger(line.capacityPoints) },
    { key: 'currentProductId', label: 'Trenutni proizvod', longText: true, render: (line) => (line.currentProductId ? productName(line.currentProductId) : '-') },
    { key: 'idleTurns', label: 'Bez posla', render: (line) => (line.idleTurns > 0 ? `${line.idleTurns} pot.` : '-') },
    { key: 'investmentValue', label: 'Investicija', render: (line) => formatMoney(line.investmentValue) }
  ];
  const orderColumns = [
    { key: 'id', label: 'Nalog', render: (order) => `#${order.id}` },
    { key: 'productId', label: 'Proizvod', longText: true, render: (order) => productName(order.productId) },
    { key: 'purpose', label: 'Namjena', render: (order) => (order.contractBatchId ? `Ugovor (serija #${order.contractBatchId})` : 'Zaliha') },
    { key: 'quantity', label: 'Količina', render: (order) => formatInteger(order.quantity) },
    { key: 'completed', label: 'Gotovo', render: (order) => formatInteger(order.completed) },
    { key: 'dueTurn', label: 'Rok', render: (order) => (order.dueTurn ? formatTurn(order.dueTurn, timeline) : '-') },
    { key: 'unitCost', label: 'Trošak/kom', render: (order) => formatMoney(order.unitCost) }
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
