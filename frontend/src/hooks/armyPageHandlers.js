import { resolveFormationConfirmMessage } from '../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { resolveReserveSendState } from '../utils/armyQuickTransferUi';
import { resolveReserveMoveNote } from '../utils/armyReadinessUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { createEmptyArmyGroupDraft } from '../utils/simulationArmyDetailsUi';

// Akcije stranice vojske nad stanjem iz useSimulationArmyDetails: otvaranje modala, potvrde i brze
// akcije bez modala (REQ-SW-036, REQ-SW-484).
function resolveArmyPageHandlers(details) {
  const { army } = details;
  const openModal = (open) => (target) => {
    details.setModalError('');
    open(target);
  };

  return {
    // parentGroup null pravi korenski cvor, inace podgrupu izabranog holdinga.
    onOpenCreateGroup: (parentGroup = null) => {
      details.setModalError('');
      details.setGroupModal({
        isOpen: true,
        mode: 'create',
        targetGroup: parentGroup,
        initialDraft: createEmptyArmyGroupDraft(parentGroup ? parentGroup.id : null)
      });
    },
    onOpenEditGroup: (group) => {
      details.setModalError('');
      details.setGroupModal({
        isOpen: true,
        mode: 'edit',
        targetGroup: group,
        initialDraft: { name: group.name, type: group.type, parentGroupId: group.parentGroupId }
      });
    },
    onOpenAddWeapon: () => {
      details.setModalError('');
      details.setIsWeaponModalOpen(true);
    },
    onDeleteGroup: async (group) => {
      if (!window.confirm(`Obrisati grupu/jedinicu "${resolveArmyGroupDisplayName(group)}"?`)) return;
      await details.deleteGroup(group);
    },
    onDisbandUnit: async (group) => {
      const name = resolveArmyGroupDisplayName(group);
      if (!window.confirm(
        `Raspustiti jedinicu "${name}"?\n\nLjudstvo se demobilise, a sve naoruzanje prelazi u Rezervu. Jedinica se brise.`
      )) return;
      await details.disbandUnit(group);
    },
    onSetGroupFormation: async (group, action) => {
      if (!window.confirm(resolveFormationConfirmMessage(group, action, resolveArmyGroupDisplayName(group)))) return;
      await details.setGroupFormation(group, action);
    },
    onSendToReserve: async (stack) => {
      const { quantity, disabledReason } = resolveReserveSendState(stack, army.defaultGroupId);
      if (disabledReason) return;
      const reserveGroup = army.groups.find((group) => group.isDefault) ?? null;
      const note = resolveReserveMoveNote(stack, reserveGroup);
      const question = `Poslati ${formatRoundedNumber(quantity)} kom "${stack.name}" u Rezervu?`;
      if (!window.confirm(note ? `${question}\n\n${note}` : question)) return;
      await details.sendStackToReserve(stack);
    },
    onOpenTransfer: (stack, targetGroupId = null) => {
      details.setModalError('');
      details.setTransferRequest({ stack, targetGroupId });
    },
    onOpenConvertGroup: openModal(details.setConversionGroup),
    onOpenArmyTransfer: openModal(details.setArmyTransferStack),
    onOpenGroupArmyTransfer: openModal(details.setGroupArmyTransferGroup),
    onOpenModernize: openModal(details.setModernizeStack),
    onOpenRetire: openModal(details.setRetireStack),
    onRefillNode: details.refillNode,
    onUpgradeNode: details.upgradeNode,
    onSetGroupPersonnel: details.setGroupPersonnel,
    onSetGroupElite: details.setGroupEliteLevel,
    onPullFromLessElite: details.pullNodeFromLessElite,
    onMoveGroup: details.moveGroup,
    onDismissNotice: details.clearNotice,
    onCloseModals: details.closeAllModals,
    onGroupSubmit: details.submitGroup,
    onAddWeaponSubmit: details.submitWeaponStack,
    onTransferSubmit: details.submitTransfer,
    onArmyTransferSubmit: details.submitArmyWeaponTransfer,
    onGroupArmyTransferSubmit: details.submitGroupArmyTransfer,
    onGroupConversionSubmit: details.submitGroupConversion,
    onModernizeSubmit: details.submitModernize,
    onRetireSubmit: details.submitRetire
  };
}

export { resolveArmyPageHandlers };
