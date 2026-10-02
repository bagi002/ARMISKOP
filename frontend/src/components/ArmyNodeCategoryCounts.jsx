import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { formatRoundedNumber } from '../utils/displayNumber';

// Po kategoriji: ima / planirano (ima + nepredato iz otvorenih ugovora) (REQ-SW-181).
function ArmyNodeCategoryCounts({ node, nodeKey, incoming }) {
  return (
    <span className="armyv3-node-categories" role="note">
      <span className="armyv3-node-categories-title">Po kategorijama: ima / planirano</span>
      {armyCategoryLabels.map((category) => {
        const current = Number(node[category.key] ?? 0);
        const pending = Number(incoming?.[category.key] ?? 0);
        const planned = current + pending;
        const title = pending > 0
          ? `${category.label}: ima ${formatRoundedNumber(current)}, planirano ${formatRoundedNumber(planned)} (na putu ${formatRoundedNumber(pending)})`
          : `${category.label}: ima ${formatRoundedNumber(current)}, nista nije naruceno`;

        return (
          <span key={`${nodeKey}-${category.key}`} className={`armyv3-node-category${pending > 0 ? ' has-planned' : ''}`} title={title}>
            <em>{category.short}</em>
            <strong>
              {formatRoundedNumber(current)}
              <small> / {formatRoundedNumber(planned)}</small>
            </strong>
          </span>
        );
      })}
    </span>
  );
}

export default ArmyNodeCategoryCounts;
