import { categoryLabel, formatInteger, formatMoney, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import { Chip, DataTable } from '../ui';

function categoryColumns(closedShare) {
  return [
    {
      key: 'category', label: 'Kategorija', sortable: true, sortValue: (stats) => categoryLabel(stats.category),
      render: (stats) => (
        <>
          <strong>{categoryLabel(stats.category)}</strong>
          {stats.shortage ? <Chip tone="gold">nema robe na stanju</Chip> : null}
        </>
      )
    },
    {
      key: 'ordersLast4', label: 'Porudzbine (4 pot.)', align: 'right', sortable: true,
      render: (stats) => <>{formatInteger(stats.ordersLast4)} <span className="ui-muted">(pre {formatInteger(stats.ordersPrev4)})</span></>
    },
    { key: 'valueLast4', label: 'Vrednost', align: 'right', sortable: true, render: (stats) => formatMoney(stats.valueLast4) },
    { key: 'growth', label: 'Rast', align: 'right', sortable: true, render: (stats) => formatSignedPercent(stats.growth, 0) },
    { key: 'offersCount', label: 'Ponuda', render: (stats) => `${stats.offersCount} proizvoda · ${stats.companies} firmi` },
    { key: 'averageAdjustment', label: 'Prosecna korekcija', align: 'right', render: (stats) => formatSignedPercent(stats.averageAdjustment) },
    { key: 'hhi', label: 'Koncentracija (HHI)', align: 'right', sortable: true, render: (stats) => Number(stats.hhi ?? 0).toFixed(2) },
    { key: 'closed', label: 'Zatvoreno UN', align: 'right', render: (stats) => formatPercent(closedShare[stats.category] ?? 0, 0) },
    {
      key: 'shares', label: 'Vodece kompanije',
      render: (stats) => {
        const shares = (stats.shares ?? []).slice(0, 3);
        if (shares.length === 0) return <span className="ui-muted">bez prodaje</span>;
        return shares.map((entry) => <Chip key={entry.companyId} className="procurement-share-chip">{entry.companyName} {formatPercent(entry.share, 0)}</Chip>);
      }
    }
  ];
}

// Trziste po kategorijama: porudzbine, rast, udjeli kompanija, koncentracija i nestasica (REQ-SW-171).
function MarketCategoryTable({ categories, closedShare = {} }) {
  return (
    <DataTable label="Trziste po kategorijama" columns={categoryColumns(closedShare)} rows={categories} rowKey="category"
      emptyTitle="Nema podataka o kategorijama" />
  );
}

export default MarketCategoryTable;
