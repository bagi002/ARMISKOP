import ArmyGroupArmyTransferModal from './ArmyGroupArmyTransferModal';
import ArmyGroupConvertModal from './ArmyGroupConvertModal';
import ArmyGroupEditorModal from './ArmyGroupEditorModal';
import ArmyWeaponArmyTransferModal from './ArmyWeaponArmyTransferModal';
import ArmyWeaponModernizeModal from './ArmyWeaponModernizeModal';
import ArmyWeaponRetireModal from './ArmyWeaponRetireModal';
import ArmyWeaponStackModal from './ArmyWeaponStackModal';
import ArmyWeaponTransferModal from './ArmyWeaponTransferModal';
import { createArmyWeaponStackDraft } from '../utils/simulationArmyDetailsUi';

function SimulationArmyModals({
  army,
  simulation,
  simulationId,
  parentGroupOptions,
  groupModal,
  isWeaponModalOpen,
  transferStack,
  transferTargetGroupId,
  armyTransferStack,
  groupArmyTransferGroup,
  modernizeStack,
  modernizationPresets,
  conversionGroup,
  conversionContext,
  retireStack,
  purchaseTargetGroupId,
  modalError,
  isSaving,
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
  const shared = { isSaving, errorMessage: modalError, onClose: onCloseModals };

  return (
    <>
      <ArmyGroupEditorModal
        {...shared}
        isOpen={groupModal.isOpen}
        mode={groupModal.mode}
        initialDraft={groupModal.initialDraft}
        parentGroupOptions={parentGroupOptions}
        targetGroup={groupModal.targetGroup}
        armyGroups={army?.groups ?? []}
        mobilizationCities={army?.baseCityOptions ?? []}
        onSubmit={onGroupSubmit}
      />

      <ArmyGroupConvertModal
        {...shared}
        isOpen={Boolean(conversionGroup)}
        group={conversionGroup}
        conversionContext={conversionContext}
        armyGroups={army?.groups ?? []}
        onSubmit={onGroupConversionSubmit}
      />

      <ArmyWeaponStackModal
        {...shared}
        isOpen={isWeaponModalOpen}
        initialDraft={createArmyWeaponStackDraft(purchaseTargetGroupId)}
        simulation={simulation}
        army={army}
        groups={army.groups}
        onSubmit={onAddWeaponSubmit}
      />

      <ArmyWeaponTransferModal
        {...shared}
        isOpen={Boolean(transferStack)}
        stack={transferStack}
        groups={army.groups}
        armyId={army.id}
        reserveGroupId={army.defaultGroupId}
        initialTargetGroupId={transferTargetGroupId}
        onSubmit={onTransferSubmit}
      />

      <ArmyWeaponArmyTransferModal
        {...shared}
        isOpen={Boolean(armyTransferStack)}
        stack={armyTransferStack}
        simulation={simulation}
        simulationId={simulationId}
        sourceArmy={army}
        onSubmit={onArmyTransferSubmit}
      />

      <ArmyGroupArmyTransferModal
        {...shared}
        isOpen={Boolean(groupArmyTransferGroup)}
        group={groupArmyTransferGroup}
        simulation={simulation}
        simulationId={simulationId}
        sourceArmy={army}
        onSubmit={onGroupArmyTransferSubmit}
      />

      <ArmyWeaponModernizeModal
        {...shared}
        isOpen={Boolean(modernizeStack)}
        stack={modernizeStack}
        simulation={simulation}
        army={army}
        modernizationPresets={modernizationPresets}
        onSubmit={onModernizeSubmit}
      />

      <ArmyWeaponRetireModal
        {...shared}
        isOpen={Boolean(retireStack)}
        stack={retireStack}
        simulation={simulation}
        simulationId={simulationId}
        sourceArmy={army}
        onSubmit={onRetireSubmit}
      />
    </>
  );
}

export default SimulationArmyModals;
