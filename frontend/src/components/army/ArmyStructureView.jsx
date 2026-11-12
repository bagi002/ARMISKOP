import ArmyNodeDetailHeader from '../ArmyNodeDetailHeader';
import ArmyOrgChart from '../ArmyOrgChart';

// Pod-kartica "Raspored": izabrani cvor sa akcijama iznad dijagrama, pa ceo dijagram vojske (REQ-SW-271).
function ArmyStructureView({ commandCenter, incomingByNode, isSaving, nodeActions, onCreateRootGroup, onMoveGroup, onOpenWeapons }) {
  return (
    <div className="army-structure-view">
      <section className="panel-card army-selection-card">
        <ArmyNodeDetailHeader commandCenter={commandCenter} {...nodeActions} />
        <button type="button" className="button ghost army-selection-open" onClick={onOpenWeapons}>
          Naoruzanje ovog cvora →
        </button>
      </section>
      <ArmyOrgChart
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        isSaving={isSaving}
        onCreateRootGroup={onCreateRootGroup}
        onMoveGroup={onMoveGroup}
      />
    </div>
  );
}

export default ArmyStructureView;
