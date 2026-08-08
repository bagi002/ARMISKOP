import { useMemo } from 'react';
import ArmyCommandBar from './ArmyCommandBar';
import ArmyGroupArmyTransferModal from './ArmyGroupArmyTransferModal';
import ArmyGroupConvertModal from './ArmyGroupConvertModal';
import ArmyGroupEditorModal from './ArmyGroupEditorModal';
import ArmyNodeDetailPanel from './ArmyNodeDetailPanel';
import ArmyOrgChart from './ArmyOrgChart';
import ArmyWeaponArmyTransferModal from './ArmyWeaponArmyTransferModal';
import ArmyWeaponModernizeModal from './ArmyWeaponModernizeModal';
import ArmyWeaponRetireModal from './ArmyWeaponRetireModal';
import ArmyWeaponStackModal from './ArmyWeaponStackModal';
import ArmyWeaponTransferModal from './ArmyWeaponTransferModal';
import SimulationSidebar from './SimulationSidebar';
import useArmyCommandCenter from '../hooks/useArmyCommandCenter';
import { createArmyWeaponStackDraft } from '../utils/simulationArmyDetailsUi';
import { resolveGroupConversionContext } from '../utils/armyGroupConversionUi';

function SimulationArmyDetailsView({
  army,
  simulation,
  simulationId,
  actionError,
  groupNameById,
  parentGroupOptions,
  groupModal,
  isWeaponModalOpen,
  transferStack,
  armyTransferStack,
  groupArmyTransferGroup,
  modernizeStack,
  modernizationPresets,
  conversionGroup,
  retireStack,
  modalError,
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
  onOpenRetire,
  onCloseModals,
  onGroupSubmit,
  onAddWeaponSubmit,
  onTransferSubmit,
  onArmyTransferSubmit,
  onGroupArmyTransferSubmit,
  onGroupConversionSubmit,
  onModernizeSubmit,
  onRetireSubmit
}) {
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

      <ArmyGroupEditorModal
        isOpen={groupModal.isOpen}
        mode={groupModal.mode}
        initialDraft={groupModal.initialDraft}
        parentGroupOptions={parentGroupOptions}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onGroupSubmit}
      />

      <ArmyGroupConvertModal
        isOpen={Boolean(conversionGroup)}
        group={conversionGroup}
        conversionContext={conversionContext}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onGroupConversionSubmit}
      />

      <ArmyWeaponStackModal
        isOpen={isWeaponModalOpen}
        initialDraft={createArmyWeaponStackDraft(simulation, purchaseTargetGroupId)}
        simulation={simulation}
        army={army}
        groups={army.groups}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onAddWeaponSubmit}
      />

      <ArmyWeaponTransferModal
        isOpen={Boolean(transferStack)}
        stack={transferStack}
        groups={army.groups}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onTransferSubmit}
      />

      <ArmyWeaponArmyTransferModal
        isOpen={Boolean(armyTransferStack)}
        stack={armyTransferStack}
        simulation={simulation}
        simulationId={simulationId}
        sourceArmy={army}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onArmyTransferSubmit}
      />

      <ArmyGroupArmyTransferModal
        isOpen={Boolean(groupArmyTransferGroup)}
        group={groupArmyTransferGroup}
        simulation={simulation}
        simulationId={simulationId}
        sourceArmy={army}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onGroupArmyTransferSubmit}
      />

      <ArmyWeaponModernizeModal
        isOpen={Boolean(modernizeStack)}
        stack={modernizeStack}
        simulation={simulation}
        army={army}
        modernizationPresets={modernizationPresets}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onModernizeSubmit}
      />

      <ArmyWeaponRetireModal
        isOpen={Boolean(retireStack)}
        stack={retireStack}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onRetireSubmit}
      />
    </div>
  );
}

export default SimulationArmyDetailsView;
