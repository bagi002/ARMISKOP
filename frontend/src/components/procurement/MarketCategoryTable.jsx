import { categoryLabel, formatInteger, formatMoney, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import { Chip, DataTable } from '../ui';

// Naruceno = neisporucene serije aktivnih ugovora (REQ-SW-800): komadi, uz vrijednost i broj ugovora.
function orderedColumn(key, label, pick) {
  return {
    key, label, align: 'right', sortable: true, sortValue: (stats) => pick(stats)?.quantity ?? 0,
    render: (stats) => {
      const ordered = pick(stats);
      if (!ordered || ordered.quantity <= 0) return <span className="ui-muted">0</span>;
      return <><strong>{formatInteger(ordered.quantity)}</strong> <span className="ui-muted">({formatMoney(ordered.value)} · {ordered.contracts} ug.)</span></>;
    }
  };
}

function categoryColumns(closedShare, orderedFor) {
  const stateColumn = orderedFor ? [orderedColumn('orderedState', `Naručeno (${orderedFor.name})`, (stats) => stats.orderedState)] : [];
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
    ...stateColumn,
    orderedColumn('orderedMarket', 'Naručeno ukupno', (stats) => stats.orderedMarket),
    {
      key: 'ordersLast4', label: 'Porudžbine (4 pot.)', align: 'right', sortable: true,
      render: (stats) => <>{formatInteger(stats.ordersLast4)} <span className="ui-muted">(prije {formatInteger(stats.ordersPrev4)})</span></>
    },
    { key: 'valueLast4', label: 'Vrijednost', align: 'right', sortable: true, render: (stats) => formatMoney(stats.valueLast4) },
    { key: 'growth', label: 'Rast', align: 'right', sortable: true, render: (stats) => formatSignedPercent(stats.growth, 0) },
    { key: 'offersCount', label: 'Ponuda', render: (stats) => `${stats.offersCount} proizvoda · ${stats.companies} firmi` },
    { key: 'averageAdjustment', label: 'Prosječna korekcija', align: 'right', render: (stats) => formatSignedPercent(stats.averageAdjustment) },
    { key: 'hhi', label: 'Koncentracija (HHI)', align: 'right', sortable: true, render: (stats) => Number(stats.hhi ?? 0).toFixed(2) },
    { key: 'closed', label: 'Zatvoreno UN', align: 'right', render: (stats) => formatPercent(closedShare[stats.category] ?? 0, 0) },
    {
      key: 'shares', label: 'Vodeće kompanije',
      render: (stats) => {
        const shares = (stats.shares ?? []).slice(0, 3);
        if (shares.length === 0) return <span className="ui-muted">bez prodaje</span>;
        return shares.map((entry) => <Chip key={entry.companyId} className="procurement-share-chip">{entry.companyName} {formatPercent(entry.share, 0)}</Chip>);
      }
    }
  ];
}

// Trziste po kategorijama: naruceno, porudzbine, rast, udjeli kompanija, koncentracija i nestasica (REQ-SW-171, REQ-SW-800).
function MarketCategoryTable({ categories, closedShare = {}, orderedFor = null }) {
  return (
    <DataTable label="Tržište po kategorijama" columns={categoryColumns(closedShare, orderedFor)} rows={categories} rowKey="category"
      emptyTitle="Nema podataka o kategorijama" />
  );
}

export default MarketCategoryTable;
