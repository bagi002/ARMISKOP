import PercentStepper from './PercentStepper';
import { DataTable } from './ui';

function resolveCellClass(entry) {
  if (!entry) return 'round-category-cell empty';
  return `round-category-cell ${entry.percent !== 100 ? 'adjusted' : ''}`.trim();
}

function CategoryLossContent({ entry, label, onStep, isBusy }) {
  if (!entry) return '-';

  return (
    <>
      <div className="round-category-loss">
        <strong>{entry.lost}</strong>
        <span>
          od {entry.available} kom. {entry.canAdjust ? `(predlog ${entry.proposed})` : ''}
        </span>
      </div>
      {entry.canAdjust ? (
        <PercentStepper percent={entry.percent} maxPercent={entry.maxPercent} onStep={onStep} disabled={isBusy} label={label} />
      ) : (
        <span className="round-category-none">bez gubitaka</span>
      )}
    </>
  );
}

function buildSideColumn({ key, title, name, className, onStep, isBusy }) {
  return {
    key,
    label: `${title} - ${name}`,
    className,
    cellClassName: (row) => resolveCellClass(row[key]),
    render: (row) => (
      <CategoryLossContent
        entry={row[key]}
        label={`${key === 'attacker' ? 'Napad' : 'Odbrana'}, ${row.label}`}
        onStep={(delta) => onStep(key, row.category, delta)}
        isBusy={isBusy}
      />
    )
  };
}

function BattleRoundCategoryLossTable({ summary, attackerName, defenderName, onStep, isBusy }) {
  const columns = [
    { key: 'label', label: 'Kategorija', rowHeader: true },
    buildSideColumn({ key: 'attacker', title: 'Gubici napada', name: attackerName, className: 'attacker', onStep, isBusy }),
    buildSideColumn({ key: 'defender', title: 'Gubici odbrane', name: defenderName, className: 'defender', onStep, isBusy })
  ];

  return (
    <DataTable
      className="round-category-table"
      wrapClassName="round-category-table-wrap"
      label="Gubici po kategorijama"
      columns={columns}
      rows={summary.categories}
      rowKey="category"
      footer={(
        <tr>
          <th scope="row">Ukupno</th>
          <td>
            <strong>{summary.attacker.lostQuantity}</strong> kom. (predlog {summary.attacker.proposedQuantity})
          </td>
          <td>
            <strong>{summary.defender.lostQuantity}</strong> kom. (predlog {summary.defender.proposedQuantity})
          </td>
        </tr>
      )}
      emptyTitle="Nema kategorija"
      emptyMessage="Krug nema gubitaka po kategorijama."
    />
  );
}

export default BattleRoundCategoryLossTable;
