import { resolvePotMeta } from '../../utils/stateBudgetPotsUi';

// Vizuelni zbir procenata priliva: svaka boja je jedan budzet, prazan deo znaci da zbir nije 100%.
function StateBudgetAllocationBar({ categories, draft, total }) {
  const scale = Math.max(100, total);
  return (
    <div className="budget-allocation">
      <div className="budget-allocation-bar" role="img" aria-label={`Raspodjela priliva, zbir ${total}%`}>
        {categories.map((entry) => {
          const value = Number(draft[entry.key]) || 0;
          if (value <= 0) return null;
          return (
            <span key={entry.key} style={{ width: `${(value / scale) * 100}%`, background: resolvePotMeta(entry.key).color }} title={`${entry.label}: ${value}%`}>
              {value >= 7 ? `${value}%` : ''}
            </span>
          );
        })}
      </div>
      <ul className="budget-allocation-legend">
        {categories.map((entry) => (
          <li key={entry.key} style={{ '--pot-color': resolvePotMeta(entry.key).color }}><i aria-hidden="true" />{entry.label} <b>{Number(draft[entry.key]) || 0}%</b></li>
        ))}
      </ul>
    </div>
  );
}

export default StateBudgetAllocationBar;
