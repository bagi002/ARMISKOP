import { categoryLabel, formatMoney, formatStats } from '../../utils/procurementUi';
import { formatListedDate, formatMarketDuration, formatWithdrawnDate, resolveKnownWithdrawnTurn } from '../../utils/productLifecycleUi';
import { DataTable } from '../ui';

function withdrawnColumns(timeline, showCompany) {
  return [
    { key: 'name', label: 'Proizvod', sortable: true, render: (product) => <strong>{product.name}</strong> },
    showCompany ? { key: 'companyName', label: 'Kompanija', sortable: true } : null,
    { key: 'category', label: 'Kategorija', sortable: true, render: (product) => categoryLabel(product.category) },
    { key: 'stats', label: 'ATK / DEF / HP', render: formatStats },
    { key: 'listed', label: 'Postavljeno na market', render: (product) => formatListedDate(product, timeline) },
    {
      key: 'withdrawn', label: 'Povučeno',
      cellClassName: (product) => (resolveKnownWithdrawnTurn(product) === null ? 'ui-muted' : undefined),
      render: (product) => formatWithdrawnDate(product, timeline)
    },
    { key: 'duration', label: 'Na tržištu', render: (product) => formatMarketDuration(product, timeline) },
    { key: 'baseValue', label: 'Bazna vrijednost', align: 'right', sortable: true, render: (product) => formatMoney(product.baseValue) }
  ].filter(Boolean);
}

// Odvojena tabela povucenog naoruzanja kompanija (REQ-SW-222).
function WithdrawnProductsTable({ products, timeline, showCompany = true }) {
  return (
    <DataTable label="Povučeno naoružanje" columns={withdrawnColumns(timeline, showCompany)} rows={products}
      emptyTitle="Ništa nije povučeno" emptyMessage="Nijedno naoružanje još nije povučeno sa tržišta." />
  );
}

export default WithdrawnProductsTable;
