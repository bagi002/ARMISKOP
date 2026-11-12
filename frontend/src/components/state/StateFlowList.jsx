import { formatEur } from '../../utils/cityEconomyUi';
import { shareOf } from '../../utils/stateEconomyViewUi';

// Kratka lista priliva ili odliva: jedan red po stavci sa trakom srazmernom najvecoj stavci.
function StateFlowList({ items, emptyText, colorOf }) {
  if (items.length === 0) return <p className="muted-text state-flow-empty">{emptyText}</p>;
  const max = Math.max(...items.map((entry) => entry.amount));
  return (
    <ul className="state-flow-list">
      {items.map((entry) => (
        <li key={entry.key} title={entry.detail || undefined}>
          <span className="state-flow-name">
            <i className="state-stats-dot" style={{ background: colorOf(entry.key) }} aria-hidden="true" />
            {entry.label}
            {entry.isEstimate ? <em className="state-estimate-tag">procena</em> : null}
          </span>
          <span className="state-flow-bar" aria-hidden="true">
            <span style={{ width: `${shareOf(entry.amount, max)}%`, background: colorOf(entry.key) }} />
          </span>
          <strong>{formatEur(entry.amount)}</strong>
        </li>
      ))}
    </ul>
  );
}

export default StateFlowList;
