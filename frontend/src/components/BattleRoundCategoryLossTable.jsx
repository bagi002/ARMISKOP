import PercentStepper from './PercentStepper';

function CategoryLossCell({ entry, label, onStep, isBusy }) {
  if (!entry) {
    return <td className="round-category-cell empty">-</td>;
  }

  return (
    <td className={`round-category-cell ${entry.percent !== 100 ? 'adjusted' : ''}`}>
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
    </td>
  );
}

function BattleRoundCategoryLossTable({ summary, attackerName, defenderName, onStep, isBusy }) {
  return (
    <div className="round-category-table-wrap">
      <table className="round-category-table">
        <thead>
          <tr>
            <th scope="col">Kategorija</th>
            <th scope="col" className="attacker">Gubici napada - {attackerName}</th>
            <th scope="col" className="defender">Gubici odbrane - {defenderName}</th>
          </tr>
        </thead>
        <tbody>
          {summary.categories.map((row) => (
            <tr key={row.category}>
              <th scope="row">{row.label}</th>
              <CategoryLossCell
                entry={row.attacker}
                label={`Napad, ${row.label}`}
                onStep={(delta) => onStep('attacker', row.category, delta)}
                isBusy={isBusy}
              />
              <CategoryLossCell
                entry={row.defender}
                label={`Odbrana, ${row.label}`}
                onStep={(delta) => onStep('defender', row.category, delta)}
                isBusy={isBusy}
              />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Ukupno</th>
            <td>
              <strong>{summary.attacker.lostQuantity}</strong> kom. (predlog {summary.attacker.proposedQuantity})
            </td>
            <td>
              <strong>{summary.defender.lostQuantity}</strong> kom. (predlog {summary.defender.proposedQuantity})
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default BattleRoundCategoryLossTable;
