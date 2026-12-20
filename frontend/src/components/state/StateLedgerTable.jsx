import { formatEur } from '../../utils/cityEconomyUi';
import { formatShare } from '../../utils/stateEconomyStatsUi';
import { resolveChangeTone, resolveGroupColor } from '../../utils/stateFinanceUi';
import { isEstimatedItem } from '../../utils/stateEconomyViewUi';
import { DataTable } from '../ui';

function formatChange(value) {
  if (value === null || value === undefined) return '-';
  if (Math.abs(value) < 0.5) return 'bez promjene';
  return `${value > 0 ? '+' : '-'}${formatEur(Math.abs(value))}`;
}

// Ravan spisak redova: red grupe sa zbirom, pa stavke te grupe.
function flattenLedger(ledger) {
  return ledger.groups.flatMap((group) => [
    { ...group, rowId: `group-${group.key}`, isGroup: true },
    ...group.items.map((item) => ({ ...item, rowId: `item-${group.key}-${item.key}`, isGroup: false, groupKey: group.key }))
  ]);
}

function buildColumns({ ledger, kind, comparisonLabel, onInspect, selectedEntry }) {
  return [
    {
      key: 'label',
      label: 'Stavka',
      rowHeader: (row) => row.isGroup,
      cellClassName: (row) => (row.isGroup ? undefined : 'state-ledger-item'),
      render: (row) => (row.isGroup ? (
        <>
          <i className="state-stats-dot" style={{ background: resolveGroupColor(kind, row.key) }} aria-hidden="true" />
          {row.label}
        </>
      ) : (
        <>
          {onInspect ? (
            <button type="button" className="ks-finance-row-button" aria-pressed={row.key === selectedEntry} onClick={() => onInspect(row.key)}>
              {row.label}
            </button>
          ) : row.label}
          {isEstimatedItem(ledger, row.key) ? <em className="state-estimate-tag">procjena</em> : null}
        </>
      ))
    },
    { key: 'amount', label: 'Iznos', render: (row) => formatEur(row.amount) },
    { key: 'percent', label: 'Udio', render: (row) => formatShare(row.percent) },
    { key: 'previousAmount', label: comparisonLabel, render: (row) => (row.previousAmount === null ? '-' : formatEur(row.previousAmount)) },
    {
      key: 'change',
      label: 'Promjena',
      cellClassName: (row) => `is-${resolveChangeTone(row.change, kind)}`,
      render: (row) => formatChange(row.change)
    }
  ];
}

function LedgerFooter({ ledger, kind }) {
  const change = ledger.previousTotal === null ? null : ledger.total - ledger.previousTotal;
  return (
    <tr>
      <th>Ukupno</th>
      <td><strong>{formatEur(ledger.total)}</strong></td>
      <td>100%</td>
      <td>{ledger.previousTotal === null ? '-' : formatEur(ledger.previousTotal)}</td>
      <td className={`is-${resolveChangeTone(change, kind)}`}>{formatChange(change)}</td>
    </tr>
  );
}

// Prihodi ili rashodi godine kao tabela: red grupe sa zbirom, ispod njega stavke grupe (REQ-SW-263, REQ-SW-265, REQ-SW-273).
function StateLedgerTable({ ledger, kind, comparisonLabel, onInspect, selectedEntry }) {
  const rows = flattenLedger(ledger);
  return (
    <DataTable
      className="state-econ-table state-ledger-table"
      label="Stavke po grupama"
      columns={buildColumns({ ledger, kind, comparisonLabel, onInspect, selectedEntry })}
      rows={rows}
      rowKey="rowId"
      selectedKey={selectedEntry ? rows.find(({ key, isGroup }) => key === selectedEntry && !isGroup)?.rowId : undefined}
      rowClassName={(row) => `${row.isGroup ? 'is-group ' : ''}${row.amount > 0 ? '' : 'is-zero'}`.trim() || undefined}
      footer={<LedgerFooter ledger={ledger} kind={kind} />}
      emptyTitle="Nema stavki"
      emptyMessage="Za izabranu godinu nema evidentiranih stavki."
    />
  );
}

export default StateLedgerTable;
