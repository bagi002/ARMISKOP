import ArmyFillBar from './ArmyFillBar';
import { resolveChildGroups } from '../../utils/armyCommandCenterUi';
import { resolveFormationBadge } from '../../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../../utils/armyGroupNameUi';
import { buildNodeFormation, formatFillWithShortage, resolveFillTone } from '../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { resolveStaffingBadge } from '../../utils/armyUnitStaffingUi';
import { describeSymbol, resolveGroupSymbolSpec } from '../../utils/unitSymbolUi';
import UnitSymbol from '../units/UnitSymbol';

function resolveRowClassName({ isSelected, isMatched, dropState }) {
  const classNames = ['army-tree-row'];
  if (isSelected) classNames.push('is-selected');
  if (isMatched) classNames.push('is-matched');
  if (dropState !== 'idle') classNames.push(`is-drop-${dropState}`);
  return classNames.join(' ');
}

// Red stabla: strelica za sirenje, NATO oznaka, naziv, traka popunjenosti i broj komada; red je i cilj
// za prevlacenje naoruzanja iz tabele (REQ-SW-271, REQ-SW-484).
function ArmyTreeNavItem({ group, depth, commandCenter, stackDrag, desk = false, hideCount = false }) {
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
  const fillRatio = group.fillRatio ?? null;
  const fillLabel = fillRatio === null ? '' : formatFillWithShortage(fillRatio, buildNodeFormation(index, group)?.missing);
  const showFill = fillRatio !== null && fillRatio < 0.995;
  const dropState = stackDrag ? stackDrag.resolveDropState(groupId) : 'idle';
  const rowTitle = [badge?.label, staffingBadge, fillLabel && `popunjenost ${fillLabel}`].filter(Boolean).join(' · ');

  return (
    <li role="treeitem" aria-expanded={children.length > 0 ? isExpanded : undefined} aria-selected={isSelected}>
      <div className={resolveRowClassName({ isSelected, isMatched, dropState })} {...(stackDrag ? stackDrag.getTreeDropProps(groupId) : {})}>
        {children.length > 0 ? (
          <button type="button" className="army-tree-toggle" aria-label={isExpanded ? 'Skupi' : 'Raširi'} onClick={() => toggleGroup(groupId)}>
            {isExpanded ? '▾' : '▸'}
          </button>
        ) : <span className="army-tree-toggle is-leaf" aria-hidden="true" />}
        <button type="button" className="army-tree-select" onClick={() => selectNode(groupId)} title={rowTitle || undefined}>
          {desk ? null : <i className={`army-tree-type ${isHolding ? 'is-holding' : 'is-unit'}`} aria-hidden="true" />}
          <UnitSymbol spec={symbolSpec} size="sm" title={describeSymbol(symbolSpec)} />
          <span className="army-tree-name" title={resolveArmyGroupDisplayName(group)}>{resolveArmyGroupDisplayName(group)}</span>
          {badge ? <span className={`army-tree-flag ${badge.tone}`} aria-label={badge.label}>R</span> : null}
          {desk ? <span className={`ks-inventory-fill ${showFill ? resolveFillTone(fillRatio) : ''}`}>{fillLabel}</span> : null}
          {showFill && !desk ? (
            <ArmyFillBar ratio={fillRatio} showLabel={false} className="army-tree-fill-indicator" />
          ) : null}
          {hideCount ? null : <span className="army-tree-count">{formatRoundedNumber(group.totalWeaponCount ?? 0)}</span>}
        </button>
      </div>
      {children.length > 0 && isExpanded ? (
        <ul role="group">
          {children.map((child) => <ArmyTreeNavItem key={child.id} group={child} depth={depth + 1} desk={desk} commandCenter={commandCenter} stackDrag={stackDrag} />)}
        </ul>
      ) : null}
    </li>
  );
}

export default ArmyTreeNavItem;
