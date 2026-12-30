import { describeSelection } from '../../../utils/armyFormationBoardUi';
import SelectionSupply from '../formations/SelectionSupply';
import TaskPanel from './TaskPanel';

// Popuna izbora kao poseban posao na Karti (REQ-SW-1470): isti sadržaj koji uz Stablo i Spisak stoji u ploči izbora.
function SupplyTask({ work, commandCenter, nodeActions, isSaving, onBatch, onOpenWeapons, onOpenProcurement }) {
  const { formations } = work;
  const { index, summary: { roots } } = formations;
  const isSingle = roots.length === 1 && Number(commandCenter.selectedNodeId) === roots[0];
  return (
    <TaskPanel ref={work.panelRef} task="supply" title="Popuna" note={describeSelection(index, roots)} backLabel="Izbor" onBack={work.back}>
      <SelectionSupply hasRefill formations={formations} isSaving={isSaving} isSingle={isSingle} unit={isSingle && commandCenter.selectedNode.type === 'unit' ? commandCenter.selectedNode : null} onSetPersonnel={nodeActions.onSetGroupPersonnel} onBatch={onBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
    </TaskPanel>
  );
}

export default SupplyTask;
