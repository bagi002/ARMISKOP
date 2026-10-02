import { useMemo } from 'react';
import ArmyCommandBar from './ArmyCommandBar';
import ArmyNodeDetailPanel from './ArmyNodeDetailPanel';
import ArmyOrgChart from './ArmyOrgChart';
import ArmyProcurementPanel from './ArmyProcurementPanel';
import SimulationArmyModals from './SimulationArmyModals';
import SimulationSidebar from './SimulationSidebar';
import useArmyCommandCenter from '../hooks/useArmyCommandCenter';
import useArmyContracts from '../hooks/useArmyContracts';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { resolveGroupConversionContext } from '../utils/armyGroupConversionUi';
import { buildIncomingByNode } from '../utils/armyPlannedWeaponsUi';

function SimulationArmyDetailsView(props) {
  const {
    army,
    simulation,
    simulationId,
    actionError,
    groupNameById,
    conversionGroup,
    isSaving,
    onOpenCreateGroup,
    onMoveGroup,
    onOpenAddWeapon,
    onOpenEditGroup,
    onOpenCreateChild,
    onDeleteGroup,
    onOpenTransfer,
    onOpenArmyTransfer,
    onOpenGroupArmyTransfer,
    onOpenConvertGroup,
    onOpenModernize,
    onOpenRetire
  } = props;
  const commandCenter = useArmyCommandCenter(army);
  const armyContracts = useArmyContracts(simulationId, army.id, army);
  const incomingByNode = useMemo(
    () => buildIncomingByNode(armyContracts.contracts, army.groups, army.defaultGroupId, ARMY_ROOT_NODE_ID),
    [armyContracts.contracts, army.groups, army.defaultGroupId]
  );
  const conversionContext = useMemo(
    () => resolveGroupConversionContext(commandCenter.index, army.weaponStacks, conversionGroup),
    [army.weaponStacks, commandCenter.index, conversionGroup]
  );
  const holdingCount = army.groups.filter((group) => group.type === 'holding').length;
  const unitCount = army.groups.length - holdingCount;
  const defaultGroupName = groupNameById.get(army.defaultGroupId) ?? 'Rezerva';
  const purchaseTargetGroupId = commandCenter.selectedNode.isArmyRoot ? army.defaultGroupId : commandCenter.selectedNode.id;

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="armies" />

      <div className="simulation-main-content armyv3-page">
        <ArmyCommandBar
          army={army}
          simulationId={simulationId}
          holdingCount={holdingCount}
          unitCount={unitCount}
          defaultGroupName={defaultGroupName}
          selectedNode={commandCenter.selectedNode}
          onOpenCreateGroup={onOpenCreateGroup}
          onOpenAddWeapon={onOpenAddWeapon}
          onOpenGroupArmyTransfer={onOpenGroupArmyTransfer}
        />

        {actionError ? <p className="form-message error">{actionError}</p> : null}

        <ArmyOrgChart
          commandCenter={commandCenter}
          incomingByNode={incomingByNode}
          isSaving={isSaving}
          onCreateRootGroup={onOpenCreateGroup}
          onMoveGroup={onMoveGroup}
        />
        <ArmyNodeDetailPanel
          commandCenter={commandCenter}
          groupNameById={groupNameById}
          onBuyWeapon={onOpenAddWeapon}
          onEditGroup={onOpenEditGroup}
          onCreateChild={onOpenCreateChild}
          onConvertGroup={onOpenConvertGroup}
          onDeleteGroup={onDeleteGroup}
          onTransfer={onOpenTransfer}
          onArmyTransfer={onOpenArmyTransfer}
          onGroupArmyTransfer={onOpenGroupArmyTransfer}
          onModernize={onOpenModernize}
          onRetire={onOpenRetire}
        />
        <ArmyProcurementPanel simulationId={simulationId} simulation={simulation} armyContracts={armyContracts} groupNameById={groupNameById} groups={army.groups} />
      </div>

      <SimulationArmyModals {...props} conversionContext={conversionContext} purchaseTargetGroupId={purchaseTargetGroupId} />
    </div>
  );
}

export default SimulationArmyDetailsView;
