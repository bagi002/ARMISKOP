import { useMemo } from 'react';
import ArmyCommandBar from './ArmyCommandBar';
import ArmyNodeDetailPanel from './ArmyNodeDetailPanel';
import ArmyOrgChart from './ArmyOrgChart';
import SimulationArmyModals from './SimulationArmyModals';
import SimulationSidebar from './SimulationSidebar';
import useArmyCommandCenter from '../hooks/useArmyCommandCenter';
import { resolveGroupConversionContext } from '../utils/armyGroupConversionUi';

function SimulationArmyDetailsView(props) {
  const {
    army,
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
      </div>

      <SimulationArmyModals {...props} conversionContext={conversionContext} purchaseTargetGroupId={purchaseTargetGroupId} />
    </div>
  );
}

export default SimulationArmyDetailsView;
