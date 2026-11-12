import { resolveChildGroups } from '../../utils/armyCommandCenterUi';
import { resolveFormationBadge } from '../../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { resolveStaffingBadge } from '../../utils/armyUnitStaffingUi';
import { describeSymbol, resolveGroupSymbolSpec } from '../../utils/unitSymbolUi';
import UnitSymbol from '../units/UnitSymbol';

// Red stabla: strelica za sirenje, tip (boja), naziv, broj komada; podredjeni se uvlace (REQ-SW-271).
function ArmyTreeNavItem({ group, depth, commandCenter }) {
  const { expandedGroupIds, index, matchedGroupIds, selectNode, selectedNodeId, toggleGroup } = commandCenter;
  const groupId = Number(group.id);
  const children = resolveChildGroups(index, groupId);
  const isExpanded = expandedGroupIds.has(groupId);
  const isSelected = Number(selectedNodeId) === groupId;
  const isMatched = Boolean(matchedGroupIds?.has(groupId));
  const badge = resolveFormationBadge(group);
  const isHolding = group.type === 'holding';
  const staffingBadge = resolveStaffingBadge(group);
  const symbolSpec = resolveGroupSymbolSpec(group, commandCenter.stateColor);

  return (
    <li role="treeitem" aria-expanded={children.length > 0 ? isExpanded : undefined} aria-selected={isSelected}>
      <div className={`army-tree-row${isSelected ? ' is-selected' : ''}${isMatched ? ' is-matched' : ''}`} style={{ '--depth': depth }}>
        {children.length > 0 ? (
          <button type="button" className="army-tree-toggle" aria-label={isExpanded ? 'Skupi' : 'Rasiri'} onClick={() => toggleGroup(groupId)}>
            {isExpanded ? '▾' : '▸'}
          </button>
        ) : <span className="army-tree-toggle is-leaf" aria-hidden="true" />}
        <button type="button" className="army-tree-select" onClick={() => selectNode(groupId)} title={[badge?.label, staffingBadge].filter(Boolean).join(' · ') || undefined}>
          <i className={`army-tree-type ${isHolding ? 'is-holding' : 'is-unit'}`} aria-hidden="true" />
          <UnitSymbol spec={symbolSpec} size="sm" title={describeSymbol(symbolSpec)} />
          <span className="army-tree-name" title={resolveArmyGroupDisplayName(group)}>{resolveArmyGroupDisplayName(group)}</span>
          {staffingBadge ? <span className="army-staffing-badge">{staffingBadge.split(' · ')[0]}</span> : null}
          {badge ? <span className={`army-tree-flag ${badge.tone}`} aria-label={badge.label}>R</span> : null}
          <span className="army-tree-count">{formatRoundedNumber(group.totalWeaponCount ?? 0)}</span>
        </button>
      </div>
      {children.length > 0 && isExpanded ? (
        <ul role="group">
          {children.map((child) => <ArmyTreeNavItem key={child.id} group={child} depth={depth + 1} commandCenter={commandCenter} />)}
        </ul>
      ) : null}
    </li>
  );
}

export default ArmyTreeNavItem;
