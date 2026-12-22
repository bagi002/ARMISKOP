import UnitSymbol from '../../units/UnitSymbol';
import { resolveBranchId, resolveCreateError, resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { isBranching } from '../../../utils/armyTreeUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { resolveGroupSymbolSpec } from '../../../utils/unitSymbolUi';
import ArmyTreeCard from './ArmyTreeCard';

function UnitStack({ units, tree, children }) {
  return (
    <ul className="ks-tree-stack">
      {units.map(({ row }) => <li key={row.id}><ArmyTreeCard row={row} tree={tree} /></li>)}
      {children}
    </ul>
  );
}

// Mjesto za novu formaciju (REQ-SW-1370): prevučene ili izabrane jedinice odmah ulaze u nju, a bez izbora se otvara unos.
function NewFormationSlot({ parent, tree }) {
  const { drag, formations: { index, summary }, isSaving, onCreateChild, onCreateFormation } = tree;
  const key = `nova-${parent.id}`;
  const resolveError = (ids) => resolveCreateError(index, ids, parent.id);
  const branchId = resolveBranchId(index, parent.group);
  const canUseSelection = summary.roots.length > 0 && !resolveError(summary.roots)
    && summary.roots.every((id) => resolveBranchId(index, index.groupsById.get(id)) === branchId);
  const create = (groupIds) => onCreateFormation({ groupIds, parentGroupId: parent.id });
  return (
    <li className="ks-tree-slot-item">
      <button type="button" className={`ks-tree-slot ${drag.resolveTargetClass(key, resolveError)}`} disabled={isSaving || parent.group.canAddChild === false}
        onClick={() => (canUseSelection ? create(summary.roots) : onCreateChild(parent.group))}
        aria-label={`Nova formacija: ${parent.name}`} title={canUseSelection ? 'Napravi formaciju i odmah prebaci izbor u nju' : 'Nova formacija: prevuci jedinice ovdje ili klikni za unos'}
        {...drag.getTargetProps(key, resolveError, create)}>
        <strong aria-hidden="true">+</strong>
        <span>{canUseSelection ? `Od izbora (${formatRoundedNumber(summary.roots.length)})` : 'Nova'}</span>
      </button>
    </li>
  );
}

// Grana stabla (REQ-SW-1370): cijeli stupac formacije prima prevučene jedinice, ne samo njena kartica.
function ArmyTreeBranch({ node, tree }) {
  const { drag, formations: { index, view }, isSaving, onCreateChild, onMove, stateColor } = tree;
  const { row, formations, units } = node;
  const isCollapsed = view.collapsed.has(row.id) && row.childCount > 0;
  const resolveError = (ids) => resolveMoveError(index, ids, row.id);
  const branches = isBranching(node);
  return (
    <li className={`ks-tree-branch ${branches ? '' : 'is-column'} ${drag.resolveTargetClass(row.id, resolveError)}`}
      {...drag.getTargetProps(row.id, resolveError, (ids) => onMove(ids, row.id))}>
      <ArmyTreeCard row={row} tree={tree} isCollapsed={isCollapsed} onCollapse={row.childCount > 0 ? view.toggleRow : null}>
        {isCollapsed && units.length ? (
          <span className="ks-tree-minis">{units.map((unit) => <UnitSymbol key={unit.row.id} spec={resolveGroupSymbolSpec(unit.row.group, stateColor)} size="sm" title={unit.row.name} />)}</span>
        ) : null}
      </ArmyTreeCard>
      {isCollapsed ? null : branches ? (
        <ul className="ks-tree-level">
          {formations.map((child) => <ArmyTreeBranch key={child.row.id} node={child} tree={tree} />)}
          {units.length ? <li className="ks-tree-branch is-column is-loose"><p>Bez formacije</p><UnitStack units={units} tree={tree} /></li> : null}
          <NewFormationSlot parent={row} tree={tree} />
        </ul>
      ) : (
        <UnitStack units={units} tree={tree}>
          <li><button type="button" className="ks-tree-add" disabled={isSaving || row.group.canAddChild === false} aria-label={`Dodaj jedinicu: ${row.name}`} onClick={() => onCreateChild(row.group)}>+ Jedinica</button></li>
        </UnitStack>
      )}
    </li>
  );
}

export { UnitStack };
export default ArmyTreeBranch;
