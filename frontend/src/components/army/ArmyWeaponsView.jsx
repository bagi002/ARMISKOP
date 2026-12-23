import ArmyNodeDetailPanel from '../ArmyNodeDetailPanel';
import ArmyTreeNav from './ArmyTreeNav';
import useArmyStackDrag from '../../hooks/useArmyStackDrag';

// Pod-kartica "Naoruzanje": stablo jedinica levo (lepljivo), naoruzanje izabranog cvora desno (REQ-SW-271).
// Red tabele pusten na cvor stabla otvara premjestanje sa vec izabranim ciljem (REQ-SW-484); izgled na Komandnom stolu REQ-SW-1371.
function ArmyWeaponsView({ desk, missingNode, openFormation, commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving, onCategoryChange, onCreateNode, nodeActions, stackActions, incomingByNode, rootDetails }) {
  const stackDrag = useArmyStackDrag({
    groups: commandCenter.index.groups,
    disabled: isSaving,
    onDropStack: (stack, targetGroupId) => stackActions.onTransfer(stack.actionStack ?? stack, targetGroupId)
  });

  return (
    <div className={desk ? 'army-weapons-view ks-army-inventory' : 'army-weapons-view'}>
      <ArmyTreeNav desk={desk} commandCenter={commandCenter} stackDrag={stackDrag} onCreateNode={onCreateNode} />
      <ArmyNodeDetailPanel
        desk={desk}
        missingNode={missingNode}
        openFormation={openFormation}
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        rootDetails={rootDetails}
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
