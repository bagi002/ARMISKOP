import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { formatWeaponStat } from '../utils/procurementUi';

// Po kategoriji: ima / planirano (ima + nepredato iz otvorenih ugovora) i zbirni poeni podstabla (REQ-SW-181, REQ-SW-286).
// Hover okvir je dovoljno širok da brojevi ima / planirano stanu unutar ćelije (REQ-SW-1330).
// `onlyPresent` izostavlja vrste kojih nema ni u jedinici ni u narudžbi (kartica u stablu, REQ-SW-1370).
function ArmyNodeCategoryCounts({ node, nodeKey, incoming, onlyPresent = false }) {
  const categories = onlyPresent ? armyCategoryLabels.filter(({ key }) => Number(node[key] ?? 0) > 0 || Number(incoming?.[key] ?? 0) > 0) : armyCategoryLabels;
  return (
    <span className="armyv3-node-categories" role="note">
      <span className="armyv3-node-categories-title">Po kategorijama: ima / planirano, poeni</span>
      {categories.map((category) => {
        const current = Number(node[category.key] ?? 0);
        const pending = Number(incoming?.[category.key] ?? 0);
        const planned = current + pending;
        const points = Number(node.categoryPoints?.[category.value] ?? 0);
        const title = pending > 0
          ? `${category.label}: ima ${formatRoundedNumber(current)}, planirano ${formatRoundedNumber(planned)} (na putu ${formatRoundedNumber(pending)})`
          : `${category.label}: ima ${formatRoundedNumber(current)}, ništa nije naručeno`;
        const pointsTitle = `${title}; poeni ${formatWeaponStat(points)}`;

        return (
          <span key={`${nodeKey}-${category.key}`} className={`armyv3-node-category${pending > 0 ? ' has-planned' : ''}`} title={pointsTitle}>
            <em>{category.short}</em>
            <strong>
              {formatRoundedNumber(current)}
              <small> / {formatRoundedNumber(planned)}</small>
            </strong>
            <span className="armyv3-node-category-points">{formatWeaponStat(points)} p</span>
          </span>
        );
      })}
    </span>
  );
}

export default ArmyNodeCategoryCounts;
