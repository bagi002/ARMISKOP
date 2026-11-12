import { Link, useParams } from 'react-router-dom';
import SimulationArmyDetailsView from '../components/SimulationArmyDetailsView';
import { createEmptyArmyGroupDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { resolveFormationConfirmMessage } from '../utils/armyFormationUi';
import useSimulationArmyDetails from '../hooks/useSimulationArmyDetails';

function SimulationArmyDetailsPage() {
  const { simulationId, armyId } = useParams();

  const {
    actionError,
    army,
    armyTransferStack,
    closeAllModals,
    conversionGroup,
    deleteGroup,
    error,
    groupArmyTransferGroup,
    groupModal,
    groupNameById,
    isLoading,
    isSaving,
    isWeaponModalOpen,
    modalError,
    moveGroup,
    modernizationPresets,
    modernizeStack,
    parentGroupOptions,
    retireStack,
    setArmyTransferStack,
    setConversionGroup,
    setGroupArmyTransferGroup,
    setGroupModal,
    setIsWeaponModalOpen,
    setModalError,
    setModernizeStack,
    setGroupFormation,
    setGroupPersonnel,
    refillGroup,
    upgradeGroup,
    setRetireStack,
    setTransferStack,
    simulation,
    submitArmyWeaponTransfer,
    submitGroup,
    submitGroupArmyTransfer,
    submitGroupConversion,
    submitModernize,
    submitRetire,
    submitTransfer,
    submitWeaponStack,
    transferStack
  } = useSimulationArmyDetails(simulationId, armyId);

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje detalja vojske...</p>
      </section>
    );
  }

  if (error || !simulation || !army) {
    return (
      <section className="panel-card">
        <h1>Detalji vojske nisu dostupni</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}/armies`} className="button secondary">
          Nazad na listu vojski
        </Link>
      </section>
    );
  }

  return (
    <SimulationArmyDetailsView
      army={army}
      simulation={simulation}
      simulationId={simulationId}
      actionError={actionError}
      groupNameById={groupNameById}
      parentGroupOptions={parentGroupOptions}
      groupModal={groupModal}
      isWeaponModalOpen={isWeaponModalOpen}
      transferStack={transferStack}
      armyTransferStack={armyTransferStack}
      groupArmyTransferGroup={groupArmyTransferGroup}
      modernizeStack={modernizeStack}
      modernizationPresets={modernizationPresets}
      conversionGroup={conversionGroup}
      retireStack={retireStack}
      modalError={modalError}
      isSaving={isSaving}
      onOpenCreateGroup={() => {
        setModalError('');
        setGroupModal({ isOpen: true, mode: 'create', targetGroup: null, initialDraft: createEmptyArmyGroupDraft() });
      }}
      onMoveGroup={moveGroup}
      onOpenAddWeapon={() => {
        setModalError('');
        setIsWeaponModalOpen(true);
      }}
      onOpenEditGroup={(group) => {
        setModalError('');
        setGroupModal({
          isOpen: true,
          mode: 'edit',
          targetGroup: group,
          initialDraft: {
            name: group.name,
            type: group.type,
            parentGroupId: group.parentGroupId
          }
        });
      }}
      onOpenCreateChild={(group) => {
        setModalError('');
        setGroupModal({
          isOpen: true,
          mode: 'create',
          targetGroup: group,
          initialDraft: createEmptyArmyGroupDraft(group.id)
        });
      }}
      onDeleteGroup={async (group) => {
        const confirmationMessage = `Obrisati grupu/jedinicu "${resolveArmyGroupDisplayName(group)}"?`;

        if (!window.confirm(confirmationMessage)) {
          return;
        }

        await deleteGroup(group.id);
      }}
      onSetGroupFormation={async (group, action) => {
        if (!window.confirm(resolveFormationConfirmMessage(group, action, resolveArmyGroupDisplayName(group)))) {
          return;
        }

        await setGroupFormation(group.id, action);
      }}
      onRefillGroup={(group) => refillGroup(group.id)}
      onUpgradeGroup={(group) => upgradeGroup(group.id)}
      onSetGroupPersonnel={setGroupPersonnel}
      onOpenConvertGroup={(group) => {
        setModalError('');
        setConversionGroup(group);
      }}
      onOpenTransfer={(stack) => {
        setModalError('');
        setTransferStack(stack);
      }}
      onOpenArmyTransfer={(stack) => {
        setModalError('');
        setArmyTransferStack(stack);
      }}
      onOpenGroupArmyTransfer={(group) => {
        setModalError('');
        setGroupArmyTransferGroup(group);
      }}
      onOpenModernize={(stack) => {
        setModalError('');
        setModernizeStack(stack);
      }}
      onOpenRetire={(stack) => {
        setModalError('');
        setRetireStack(stack);
      }}
      onCloseModals={closeAllModals}
      onGroupSubmit={submitGroup}
      onAddWeaponSubmit={submitWeaponStack}
      onTransferSubmit={submitTransfer}
      onArmyTransferSubmit={submitArmyWeaponTransfer}
      onGroupArmyTransferSubmit={submitGroupArmyTransfer}
      onGroupConversionSubmit={submitGroupConversion}
      onModernizeSubmit={submitModernize}
      onRetireSubmit={submitRetire}
    />
  );
}

export default SimulationArmyDetailsPage;
