import { useMemo } from 'react';
import ArmyNodeDetailPanel from '../ArmyNodeDetailPanel';
import ArmyCategoryLedger from './ArmyCategoryLedger';
import ArmyTreeNav from './ArmyTreeNav';
import WeaponWearLedger from './weapons/WeaponWearLedger';
import useArmyStackDrag from '../../hooks/useArmyStackDrag';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildCategorySummary } from '../../utils/armyPageViewsUi';
import { buildIncomingPointsByCategory } from '../../utils/armyPlannedWeaponsUi';
import { listRenewalStacks } from '../../utils/armyReviewUi';
import { armyCategoryLabels } from '../../utils/simulationArmyDetailsUi';
import { buildUnitShortage } from '../../utils/armyUnitShortageUi';
import { buildWeaponWear } from '../../utils/armyWearUi';

// Udjeli, poeni i broj tipova po kategoriji cijele vojske (REQ-SW-1335, REQ-SW-1339); sa Pregleda su prešli ovdje (REQ-SW-1431).
function WholeArmyLedger({ army, armyContracts, incoming, onOpenCategory }) {
  const categories = useMemo(() => buildCategorySummary(army, incoming, buildIncomingPointsByCategory(armyContracts?.contracts)), [army, armyContracts?.contracts, incoming]);
  const shortage = useMemo(() => buildUnitShortage(army, incoming), [army, incoming]);
  return <ArmyCategoryLedger categories={categories} shortage={shortage} onOpenCategory={onOpenCategory} />;
}

// Pod-kartica "Naoruzanje": stablo jedinica levo (lepljivo), naoruzanje izabranog cvora desno (REQ-SW-271).
// Red tabele pusten na cvor stabla otvara premjestanje sa vec izabranim ciljem (REQ-SW-484); izgled na Komandnom stolu REQ-SW-1371, REQ-SW-1435.
function ArmyWeaponsView({ army, simulation, armyContracts, wornFilter, onWornChange, missingNode, openFormation, commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving, onCategoryChange, onCreateNode, nodeActions, stackActions, incomingByNode, resolveOrderLink }) {
  const stackDrag = useArmyStackDrag({
    groups: commandCenter.index.groups,
    disabled: isSaving,
    onDropStack: (stack, targetGroupId) => stackActions.onTransfer(stack.actionStack ?? stack, targetGroupId)
  });

  const currentYear = simulation?.currentYear ?? simulation?.startYear;
  // Za obnovu: sve kategorije (?worn=1) ili samo jedna (?worn=tanks); nepoznat ključ znači sve.
  const wornCategory = armyCategoryLabels.find(({ value }) => value === wornFilter) ?? null;
  const renewalIds = useMemo(() => new Set(listRenewalStacks(army?.weaponStacks, currentYear)
    .filter(({ category }) => !wornCategory || category === wornCategory.value).map(({ id }) => Number(id))), [army?.weaponStacks, currentYear, wornCategory]);
  const wear = useMemo(() => buildWeaponWear(army?.weaponStacks, currentYear), [army?.weaponStacks, currentYear]);

  return (
    <div className="army-weapons-view ks-army-inventory">
      <ArmyTreeNav commandCenter={commandCenter} stackDrag={stackDrag} onCreateNode={onCreateNode} />
      <ArmyNodeDetailPanel
        army={army}
        resolveOrderLink={resolveOrderLink}
        missingNode={missingNode}
        renewal={{ ids: renewalIds, deadEndIds: wear.deadEndIds, isActive: Boolean(wornFilter), categoryLabel: wornCategory?.label ?? null, onChange: onWornChange }}
        ledger={commandCenter.selectedNode.isArmyRoot
          ? <WholeArmyLedger army={army} armyContracts={armyContracts} incoming={incomingByNode?.get(ARMY_ROOT_NODE_ID)} onOpenCategory={onCategoryChange} /> : null}
        wearLedger={commandCenter.selectedNode.isArmyRoot ? <WeaponWearLedger wear={wear} onOpenCategory={onCategoryChange} /> : null}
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
