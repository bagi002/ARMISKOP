import ArmyFillBar from './army/ArmyFillBar';
import { resolveUnitFill } from '../utils/armyReviewUi';
import { buildNodeFormation } from '../utils/armyNodeFormationUi';
import { GameButton, Chip } from './ui';
import ArmyNodeCategoryCounts from './ArmyNodeCategoryCounts';
import UnitSymbol from './units/UnitSymbol';
import { describeSymbol, resolveGroupSymbolSpec } from '../utils/unitSymbolUi';
import { resolveChildGroups } from '../utils/armyCommandCenterUi';
import { resolveFormationBadge } from '../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveEliteLabel } from '../../../shared/weapons/unitElitePolicy.js';

function resolveNodeClassName({ isDragged, isHolding, isMatched, isSelected, dropTargetState }) {
  const classNames = ['armyv3-node', isHolding ? 'is-holding' : 'is-unit'];

  if (isSelected) {
    classNames.push('is-selected');
  }

  if (isMatched) {
    classNames.push('is-matched');
  }

  if (isDragged) {
    classNames.push('is-node-dragging');
  }

  if (dropTargetState !== 'idle') {
    classNames.push(`is-drop-${dropTargetState}`);
  }

  return classNames.join(' ');
}

function ArmyOrgChartNode({ group, commandCenter, incomingByNode, dragAndDrop, onOpenNode, onNodeMenu }) {
  const { expandedGroupIds, index, matchedGroupIds, selectNode, selectedNodeId, toggleGroup } = commandCenter;

  const groupId = Number(group.id);
  const childGroups = resolveChildGroups(index, groupId);
  const isExpanded = expandedGroupIds.has(groupId);
  const isSelected = Number(selectedNodeId) === groupId;
  const isMatched = Boolean(matchedGroupIds && matchedGroupIds.has(groupId));
  const isHolding = group.type === 'holding';
  const isDragged = dragAndDrop.draggedGroupId === groupId;
  const dropTargetState = dragAndDrop.resolveDropTargetState(groupId);
  const fillRatio = isHolding ? buildNodeFormation(index, group)?.fillRatio : resolveUnitFill(group);
  const formationBadge = resolveFormationBadge(group);
  const symbolSpec = resolveGroupSymbolSpec(group, commandCenter.stateColor);

  return (
    <li>
      <article
        className={resolveNodeClassName({ dropTargetState, isDragged, isHolding, isMatched, isSelected })}
        {...dragAndDrop.getDropTargetProps(groupId)}
      >
        <button
          type="button"
          className="armyv3-node-select"
          aria-pressed={isSelected}
          title="Klik bira čvor, desni klik ga otvara u panelu izabrane jedinice, dvoklik otvara naoružanje, prevlačenje premješta"
          onClick={() => selectNode(groupId)}
          onDoubleClick={onOpenNode ? () => onOpenNode(groupId) : undefined}
          onContextMenu={onNodeMenu ? (event) => {
            event.preventDefault();
            onNodeMenu(groupId);
          } : undefined}
          {...dragAndDrop.getDragSourceProps(groupId)}
        >
          <span className="armyv3-node-title">
            <UnitSymbol spec={symbolSpec} size="md" title={describeSymbol(symbolSpec)} />
            <strong>{resolveArmyGroupDisplayName(group)}</strong>
            <span className={`state-badge ${isHolding ? 'confederation' : 'member'}`}>{isHolding ? 'Grupa' : 'Jedinica'}</span>
            {group.isDefault ? <span className="state-badge member">Glavna rezerva</span> : null}
            {!isHolding && !group.isDefault && Number(group.eliteLevel ?? 1) > 1 ? (
              <span className="state-badge member" title={`Elitnost: ${resolveEliteLabel(group.eliteLevel)}`}>{'★'.repeat(Number(group.eliteLevel))}</span>
            ) : null}
            {formationBadge && Number(group.zoneOwnerGroupId) === groupId ? (
              <span className={`army-readiness-badge ${formationBadge.tone}`}>{formationBadge.label}</span>
            ) : null}
          </span>

          <span className="armyv3-node-headline">
            <span>
              <em>Ukupno</em>
              <strong>{formatRoundedNumber(group.totalWeaponCount ?? 0)}</strong>
            </span>
            <span>
              <em>Bez podređenih</em>
              <strong>{formatRoundedNumber(group.directTotalWeaponCount ?? 0)}</strong>
            </span>
            <span>
              <em>Poeni</em>
              <strong>{formatRoundedNumber(group.points ?? 0)}</strong>
            </span>
            {Number(group.totalPersonnel ?? 0) > 0 ? (
              <span title={group.effectiveUnitTypeLabel ?? undefined}>
                <em>Ljudi</em>
                <strong>{formatRoundedNumber(group.totalPersonnel)}</strong>
              </span>
            ) : null}
          </span>

          {!group.isDefault ? <ArmyFillBar ratio={fillRatio} /> : null}
          <span className="army-node-status">
            {group.engagedBattleId != null || group.hasEngagedDescendant ? <Chip tone="red">U bitci</Chip> : null}
            {group.mapCell != null && !group.isDefault && !group.branchKind ? <Chip tone="blue">Na mapi{group.locationName ? ` · ${group.locationName}` : ''}</Chip> : null}
          </span>
          <ArmyNodeCategoryCounts node={group} nodeKey={groupId} incoming={incomingByNode?.get(groupId)} />
        </button>

        {onNodeMenu ? <GameButton size="small" variant="ghost" onClick={() => onNodeMenu(groupId)}>Detalji</GameButton> : null}
        <span className="armyv3-node-drag-handle" aria-hidden="true">⠿</span>

        {childGroups.length > 0 ? (
          <button
            type="button"
            className="armyv3-node-toggle"
            aria-expanded={isExpanded}
            onClick={() => toggleGroup(groupId)}
          >
            {isExpanded ? `− Skupi (${childGroups.length})` : `+ Prikaži podređene (${childGroups.length})`}
          </button>
        ) : null}
      </article>

      {childGroups.length > 0 && isExpanded ? (
        <ul className="armyv3-chart-level">
          {childGroups.map((childGroup) => (
            <ArmyOrgChartNode
              key={childGroup.id}
              group={childGroup}
              commandCenter={commandCenter}
              incomingByNode={incomingByNode}
              dragAndDrop={dragAndDrop}
              onOpenNode={onOpenNode}
              onNodeMenu={onNodeMenu}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default ArmyOrgChartNode;
