import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { formatRoundedNumber } from '../utils/displayNumber';

// Po kategoriji: ima / planirano (ima + nepredato iz otvorenih ugovora) i zbirni poeni podstabla (REQ-SW-181, REQ-SW-286).
function ArmyNodeCategoryCounts({ node, nodeKey, incoming }) {
  return (
    <span className="armyv3-node-categories" role="note">
      <span className="armyv3-node-categories-title">Po kategorijama: ima / planirano, poeni</span>
      {armyCategoryLabels.map((category) => {
        const current = Number(node[category.key] ?? 0);
        const pending = Number(incoming?.[category.key] ?? 0);
        const planned = current + pending;
        const points = Number(node.categoryPoints?.[category.value] ?? 0);
        const title = pending > 0
          ? `${category.label}: ima ${formatRoundedNumber(current)}, planirano ${formatRoundedNumber(planned)} (na putu ${formatRoundedNumber(pending)})`
          : `${category.label}: ima ${formatRoundedNumber(current)}, nista nije naruceno`;
        const pointsTitle = `${title}; poeni ${formatRoundedNumber(points)}`;

        return (
          <span key={`${nodeKey}-${category.key}`} className={`armyv3-node-category${pending > 0 ? ' has-planned' : ''}`} title={pointsTitle}>
            <em>{category.short}</em>
            <strong>
              {formatRoundedNumber(current)}
              <small> / {formatRoundedNumber(planned)}</small>
            </strong>
            <span className="armyv3-node-category-points">{formatRoundedNumber(points)} p</span>
          </span>
        );
      })}
    </span>
  );
}

export default ArmyNodeCategoryCounts;
