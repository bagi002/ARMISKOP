import ArmyOrgChart from '../ArmyOrgChart';
import ArmyNodeHeader from './node/ArmyNodeHeader';

// Pod-kartica "Raspored": sazeto zaglavlje izabranog cvora iznad dijagrama cele vojske (REQ-SW-271, REQ-SW-483).
// Plocica kategorije i dvoklik na karticu dijagrama otvaraju Naoruzanje tog cvora (REQ-SW-484).
function ArmyStructureView({ commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onOpenWeapons }) {
  return (
    <div className="army-structure-view">
      <section className="panel-card army-selection-card">
        <ArmyNodeHeader
          commandCenter={commandCenter}
          nodeActions={nodeActions}
          isSaving={isSaving}
          onSelectCategory={(category) => onOpenWeapons({ cat: category })}
          extraAction={(
            <button type="button" className="button ghost" onClick={() => onOpenWeapons()}>Naoruzanje cvora →</button>
          )}
        />
      </section>
      <ArmyOrgChart
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        isSaving={isSaving}
        onCreateRootGroup={nodeActions.onCreateRootGroup}
        onMoveGroup={onMoveGroup}
        onOpenNode={(nodeId) => onOpenWeapons({ node: nodeId })}
      />
    </div>
  );
}

export default ArmyStructureView;
