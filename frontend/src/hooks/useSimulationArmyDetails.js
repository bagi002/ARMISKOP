import { useEffect, useMemo, useState } from 'react';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';
import { createEmptyArmyGroupDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { resolveParentGroupOptions } from './simulationArmyDetailsHelpers';
import { resolveArmyMutationHandlers } from './simulationArmyMutationHandlers';
import useWeaponModernizationPresets from './useWeaponModernizationPresets';

function useSimulationArmyDetails(simulationId, armyId) {
  const [simulation, setSimulation] = useState(null);
  const [army, setArmy] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [actionError, setActionError] = useState('');
  const [groupModal, setGroupModal] = useState({
    isOpen: false,
    mode: 'create',
    targetGroup: null,
    initialDraft: createEmptyArmyGroupDraft()
  });
  const [isWeaponModalOpen, setIsWeaponModalOpen] = useState(false);
  const [transferStack, setTransferStack] = useState(null);
  const [armyTransferStack, setArmyTransferStack] = useState(null);
  const [groupArmyTransferGroup, setGroupArmyTransferGroup] = useState(null);
  const [modernizeStack, setModernizeStack] = useState(null);
  const [retireStack, setRetireStack] = useState(null);
  const [conversionGroup, setConversionGroup] = useState(null);
  const { modernizationPresets, refreshModernizationPresets } = useWeaponModernizationPresets(simulationId);

  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    setError('');

    async function loadArmyDetails() {
      try {
        const [simulationResponse, armyResponse] = await Promise.all([
          fetchSimulationById(simulationId),
          fetchSimulationArmyById(simulationId, armyId)
        ]);

        if (!isActive) {
          return;
        }

        setSimulation(simulationResponse);
        setArmy(armyResponse);
        setError('');
      } catch (loadError) {
        if (isActive) {
          setError(loadError.message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadArmyDetails();
    return () => {
      isActive = false;
    };
  }, [armyId, simulationId]);

  const groupNameById = useMemo(
    () => new Map((army?.groups ?? []).map((group) => [group.id, resolveArmyGroupDisplayName(group)])),
    [army?.groups]
  );
  const parentGroupOptions = useMemo(() => {
    const groups = army?.groups ?? [];
    const targetGroup = groupModal.mode === 'edit' ? groupModal.targetGroup : null;
    return resolveParentGroupOptions(groups, targetGroup);
  }, [army?.groups, groupModal.mode, groupModal.targetGroup]);

  const openModernizeStack = (stack) => {
    setModernizeStack(stack);

    if (stack) {
      refreshModernizationPresets();
    }
  };

  const closeAllModals = () => {
    setGroupModal({ isOpen: false, mode: 'create', targetGroup: null, initialDraft: createEmptyArmyGroupDraft() });
    setIsWeaponModalOpen(false);
    setTransferStack(null);
    setArmyTransferStack(null);
    setGroupArmyTransferGroup(null);
    setModernizeStack(null);
    setRetireStack(null);
    setConversionGroup(null);
    setModalError('');
  };

  const runArmyMutation = async (runner, options = {}) => {
    const { closeModals = true, useModalError = true, refreshSimulation = false } = options;

    try {
      setIsSaving(true);
      setActionError('');
      const updatedArmy = await runner();
      setArmy(updatedArmy);

      if (refreshSimulation) {
        try {
          const refreshedSimulation = await fetchSimulationById(simulationId);
          setSimulation(refreshedSimulation);
        } catch (_refreshError) {
          // Operacija je uspesna; prikaz budzeta ostaje na poslednjem poznatom stanju ako osvezavanje ne uspe.
        }
      }

      if (closeModals) {
        closeAllModals();
      }
    } catch (saveError) {
      if (useModalError) {
        setModalError(saveError.message);
      } else {
        setActionError(saveError.message);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const {
    deleteGroup,
    moveGroup,
    submitArmyWeaponTransfer,
    submitGroup,
    submitGroupArmyTransfer,
    submitGroupConversion,
    submitModernize,
    submitRetire,
    submitTransfer,
    submitWeaponStack
  } = resolveArmyMutationHandlers({
    simulationId,
    armyId,
    army,
    simulation,
    groupModal,
    conversionGroup,
    transferStack,
    armyTransferStack,
    groupArmyTransferGroup,
    modernizeStack,
    retireStack,
    setModalError,
    runArmyMutation,
    refreshModernizationPresets
  });

  return {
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
    setGroupArmyTransferGroup,
    setGroupModal,
    setIsWeaponModalOpen,
    setModalError,
    setConversionGroup,
    setModernizeStack: openModernizeStack,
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
  };
}

export default useSimulationArmyDetails;
