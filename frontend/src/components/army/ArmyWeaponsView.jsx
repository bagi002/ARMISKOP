import ArmyNodeDetailPanel from '../ArmyNodeDetailPanel';
import ArmyTreeNav from './ArmyTreeNav';

// Pod-kartica "Naoruzanje": stablo jedinica levo (lepljivo), naoruzanje izabranog cvora desno (REQ-SW-271).
function ArmyWeaponsView({ commandCenter, groupNameById, requestedCategory, onCategoryChange, nodeActions, stackActions }) {
  return (
    <div className="army-weapons-view">
      <ArmyTreeNav commandCenter={commandCenter} />
      <ArmyNodeDetailPanel
        commandCenter={commandCenter}
        groupNameById={groupNameById}
        requestedCategory={requestedCategory}
        onCategoryChange={onCategoryChange}
        nodeActions={nodeActions}
        stackActions={stackActions}
      />
    </div>
  );
}

export default ArmyWeaponsView;
