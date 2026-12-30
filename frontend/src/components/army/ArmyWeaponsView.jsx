import ArmyNodeDetailPanel from '../ArmyNodeDetailPanel';
import ArmyTreeNav from './ArmyTreeNav';
import useArmyStackDrag from '../../hooks/useArmyStackDrag';

// Pod-kartica "Naoruzanje": stablo jedinica levo (lepljivo), naoruzanje izabranog cvora desno (REQ-SW-271).
// Red tabele pusten na cvor stabla otvara premjestanje sa vec izabranim ciljem (REQ-SW-484); izgled na Komandnom stolu REQ-SW-1371, REQ-SW-1435.
function ArmyWeaponsView({ army, simulation, wornFilter, onWornChange, missingNode, commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving, onCategoryChange, onCreateNode, nodeActions, stackActions, incomingByNode, resolveOrderLink }) {
  const stackDrag = useArmyStackDrag({
    groups: commandCenter.index.groups,
    disabled: isSaving,
    onDropStack: (stack, targetGroupId) => stackActions.onTransfer(stack.actionStack ?? stack, targetGroupId)
  });

  return (
    <div className="army-weapons-view ks-army-inventory">
      <ArmyTreeNav commandCenter={commandCenter} stackDrag={stackDrag} onCreateNode={onCreateNode} />
      <ArmyNodeDetailPanel
        army={army}
        currentYear={simulation?.currentYear ?? simulation?.startYear}
        resolveOrderLink={resolveOrderLink}
        missingNode={missingNode}
        wornFilter={wornFilter}
        onWornChange={onWornChange}
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        groupNameById={groupNameById}
        requestedCategory={requestedCategory}
        reserveGroupId={reserveGroupId}
        isSaving={isSaving}
        stackDrag={stackDrag}
        onCategoryChange={onCategoryChange}
        nodeActions={nodeActions}
        stackActions={stackActions}
      />
    </div>
  );
}

export default ArmyWeaponsView;
