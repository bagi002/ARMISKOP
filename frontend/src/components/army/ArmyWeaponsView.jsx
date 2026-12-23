import { useMemo } from 'react';
import ArmyNodeDetailPanel from '../ArmyNodeDetailPanel';
import ArmyCategoryLedger from './ArmyCategoryLedger';
import ArmyTreeNav from './ArmyTreeNav';
import useArmyStackDrag from '../../hooks/useArmyStackDrag';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildCategorySummary } from '../../utils/armyPageViewsUi';
import { buildIncomingPointsByCategory } from '../../utils/armyPlannedWeaponsUi';
import { listRenewalStacks } from '../../utils/armyReviewUi';
import { buildUnitShortage } from '../../utils/armyUnitShortageUi';

// Udjeli, poeni i broj tipova po kategoriji cijele vojske (REQ-SW-1335, REQ-SW-1339); sa Pregleda su prešli ovdje (REQ-SW-1431).
function WholeArmyLedger({ army, armyContracts, incoming, onOpenCategory }) {
  const categories = useMemo(() => buildCategorySummary(army, incoming, buildIncomingPointsByCategory(armyContracts?.contracts)), [army, armyContracts?.contracts, incoming]);
  const shortage = useMemo(() => buildUnitShortage(army, incoming), [army, incoming]);
  return <ArmyCategoryLedger categories={categories} shortage={shortage} onOpenCategory={onOpenCategory} />;
}

// Pod-kartica "Naoruzanje": stablo jedinica levo (lepljivo), naoruzanje izabranog cvora desno (REQ-SW-271).
// Red tabele pusten na cvor stabla otvara premjestanje sa vec izabranim ciljem (REQ-SW-484); izgled na Komandnom stolu REQ-SW-1371, REQ-SW-1435.
function ArmyWeaponsView({ desk, army, simulation, armyContracts, onlyWorn, onWornChange, missingNode, openFormation, commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving, onCategoryChange, onCreateNode, nodeActions, stackActions, incomingByNode, resolveOrderLink }) {
  const stackDrag = useArmyStackDrag({
    groups: commandCenter.index.groups,
    disabled: isSaving,
    onDropStack: (stack, targetGroupId) => stackActions.onTransfer(stack.actionStack ?? stack, targetGroupId)
  });

  const renewalIds = useMemo(
    () => new Set(listRenewalStacks(army?.weaponStacks, simulation?.currentYear ?? simulation?.startYear).map(({ id }) => Number(id))),
    [army?.weaponStacks, simulation]
  );

  return (
    <div className={desk ? 'army-weapons-view ks-army-inventory' : 'army-weapons-view'}>
      <ArmyTreeNav desk={desk} commandCenter={commandCenter} stackDrag={stackDrag} onCreateNode={onCreateNode} />
      <ArmyNodeDetailPanel
        desk={desk}
        army={army}
        resolveOrderLink={resolveOrderLink}
        missingNode={missingNode}
        renewal={desk ? { ids: renewalIds, isActive: onlyWorn, onChange: onWornChange } : null}
        ledger={desk && commandCenter.selectedNode.isArmyRoot
          ? <WholeArmyLedger army={army} armyContracts={armyContracts} incoming={incomingByNode?.get(ARMY_ROOT_NODE_ID)} onOpenCategory={onCategoryChange} /> : null}
        openFormation={openFormation}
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
