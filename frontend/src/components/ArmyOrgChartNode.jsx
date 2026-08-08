import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { resolveChildGroups } from '../utils/armyCommandCenterUi';
import { formatRoundedNumber } from '../utils/displayNumber';

function resolveNodeClassName({ isSelected, isMatched, isHolding }) {
  const classNames = ['armyv3-node', isHolding ? 'is-holding' : 'is-unit'];

  if (isSelected) {
    classNames.push('is-selected');
  }

  if (isMatched) {
    classNames.push('is-matched');
  }

  return classNames.join(' ');
}

function ArmyOrgChartNode({ group, commandCenter }) {
  const { expandedGroupIds, index, matchedGroupIds, selectNode, selectedNodeId, toggleGroup } = commandCenter;

  const groupId = Number(group.id);
  const childGroups = resolveChildGroups(index, groupId);
  const isExpanded = expandedGroupIds.has(groupId);
  const isSelected = Number(selectedNodeId) === groupId;
  const isMatched = Boolean(matchedGroupIds && matchedGroupIds.has(groupId));
  const isHolding = group.type === 'holding';

  return (
    <li>
      <article className={resolveNodeClassName({ isHolding, isMatched, isSelected })}>
        <button type="button" className="armyv3-node-select" aria-pressed={isSelected} onClick={() => selectNode(groupId)}>
          <span className="armyv3-node-title">
            <strong>{group.name}</strong>
            <span className={`state-badge ${isHolding ? 'confederation' : 'member'}`}>{isHolding ? 'Holding' : 'Jedinica'}</span>
            {group.isDefault ? <span className="state-badge member">Default</span> : null}
          </span>

          <span className="armyv3-node-headline">
            <span>
              <em>Ukupno</em>
              <strong>{formatRoundedNumber(group.totalWeaponCount ?? 0)}</strong>
            </span>
            <span>
              <em>Direktno</em>
              <strong>{formatRoundedNumber(group.directTotalWeaponCount ?? 0)}</strong>
            </span>
            <span>
              <em>Poeni</em>
              <strong>{formatRoundedNumber(group.points ?? 0)}</strong>
            </span>
          </span>

          <span className="armyv3-node-categories" role="note">
            <span className="armyv3-node-categories-title">Naoruzanje po kategorijama</span>
            {armyCategoryLabels.map((category) => (
              <span key={`${groupId}-${category.key}`} className="armyv3-node-category" title={category.label}>
                <em>{category.short}</em>
                <strong>{formatRoundedNumber(group[category.key] ?? 0)}</strong>
              </span>
            ))}
          </span>
        </button>

        {childGroups.length > 0 ? (
          <button
            type="button"
            className="armyv3-node-toggle"
            aria-expanded={isExpanded}
            onClick={() => toggleGroup(groupId)}
          >
            {isExpanded ? `− Skupi (${childGroups.length})` : `+ Prikazi podredjene (${childGroups.length})`}
          </button>
        ) : null}
      </article>

      {childGroups.length > 0 && isExpanded ? (
        <ul className="armyv3-chart-level">
          {childGroups.map((childGroup) => (
            <ArmyOrgChartNode key={childGroup.id} group={childGroup} commandCenter={commandCenter} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default ArmyOrgChartNode;
