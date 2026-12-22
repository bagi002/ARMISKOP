import { resolveFormationConfirmMessage } from '../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { resolveReserveSendState } from '../utils/armyQuickTransferUi';
import { resolveReserveMoveNote } from '../utils/armyReadinessUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { createEmptyArmyGroupDraft } from '../utils/simulationArmyDetailsUi';

// Akcije stranice vojske nad stanjem iz useSimulationArmyDetails: otvaranje modala, potvrde i brze
// akcije bez modala (REQ-SW-036, REQ-SW-484). Potvrde idu kroz ConfirmDialog (`confirm` iz useConfirm, REQ-SW-588).
function resolveArmyPageHandlers(details, { confirm = async (options) => globalThis.confirm?.(options.message) ?? false } = {}) {
  const { army } = details;
  const openModal = (open) => (target) => {
    details.setModalError('');
    open(target);
  };

  return {
    // parentGroup null pravi korenski cvor, inace podgrupu izabranog holdinga.
    onOpenCreateGroup: (parentGroup = null, cityId = null) => {
      details.setModalError('');
      details.setGroupModal({
        isOpen: true,
        mode: 'create',
        targetGroup: parentGroup,
        initialDraft: { ...createEmptyArmyGroupDraft(parentGroup ? parentGroup.id : null), ...(cityId ? { cityId: Number(cityId) } : {}) }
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
      if (!(await confirm({ title: 'Obrisati grupu?', message: `Obrisati grupu/jedinicu "${resolveArmyGroupDisplayName(group)}"?`, confirmLabel: 'Obriši', tone: 'red' }))) return;
      await details.deleteGroup(group);
    },
    onDisbandUnit: async (group) => {
      const name = resolveArmyGroupDisplayName(group);
      if (!(await confirm({
        title: 'Raspustiti jedinicu?',
        message: `Raspustiti jedinicu "${name}"?\n\nLjudstvo se demobiliše, a sve naoružanje prelazi u Rezervu. Jedinica se briše.`,
        confirmLabel: 'Raspusti',
        tone: 'red'
      }))) return;
      await details.disbandUnit(group);
    },
    onSetGroupFormation: async (group, action) => {
      if (!(await confirm({ title: 'Promjena sastava', message: resolveFormationConfirmMessage(group, action, resolveArmyGroupDisplayName(group)) }))) return;
      await details.setGroupFormation(group, action);
    },
    onSendToReserve: async (stack) => {
      const { quantity, disabledReason } = resolveReserveSendState(stack, army.defaultGroupId);
      if (disabledReason) return;
      const reserveGroup = army.groups.find((group) => group.isDefault) ?? null;
      const note = resolveReserveMoveNote(stack, reserveGroup);
      const question = `Poslati ${formatRoundedNumber(quantity)} kom "${stack.name}" u Rezervu?`;
      if (!(await confirm({ title: 'Slanje u Rezervu', message: note ? `${question}\n\n${note}` : question, confirmLabel: 'Pošalji' }))) return;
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
    onConsolidateWeapons: details.consolidateNode,
    onMoveGroup: details.moveGroup,
    onGroupBatch: details.runGroupBatch,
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
