import ArmyFormationsView from './formations/ArmyFormationsView';

// Pod-kartica "Raspored": stablo organizacije ili spisak sa kartom i radnjama (REQ-SW-1361, REQ-SW-1370).
function ArmyStructureView({
  army, commandCenter, incomingByNode, isSaving, nodeActions, onGroupBatch, onOpenWeapons, onOpenProcurement, missingNode, layout, initialSort, onLayoutChange
}) {
  return (
    <ArmyFormationsView army={army} commandCenter={commandCenter} nodeActions={nodeActions} incomingByNode={incomingByNode} isSaving={isSaving} missingNode={missingNode}
      onGroupBatch={onGroupBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} layout={layout} initialSort={initialSort} onLayoutChange={onLayoutChange} />
  );
}

export default ArmyStructureView;
