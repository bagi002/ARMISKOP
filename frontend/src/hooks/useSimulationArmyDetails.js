import { useMemo, useState } from 'react';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';
import { createEmptyArmyGroupDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { resolveParentGroupOptions } from './simulationArmyDetailsHelpers';
import { resolveArmyMutationHandlers } from './simulationArmyMutationHandlers';
import useArmyDetailsLoader from './useArmyDetailsLoader';
import useArmyNotice from './useArmyNotice';
import useWeaponModernizationPresets from './useWeaponModernizationPresets';

const CLOSED_GROUP_MODAL = Object.freeze({ isOpen: false, mode: 'create', targetGroup: null });

function useSimulationArmyDetails(simulationId, armyId) {
  const { army, error, isLoading, reload, setArmy, setSimulation, simulation } = useArmyDetailsLoader(simulationId, armyId);
  const { clearNotice, notice, showNotice } = useArmyNotice();
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [groupModal, setGroupModal] = useState({ ...CLOSED_GROUP_MODAL, initialDraft: createEmptyArmyGroupDraft() });
  const [isWeaponModalOpen, setIsWeaponModalOpen] = useState(false);
  // Premjestanje unutar vojske: red naoruzanja i (kod prevlacenja na stablo) unaprijed izabran cilj (REQ-SW-484).
  const [transferRequest, setTransferRequest] = useState({ stack: null, targetGroupId: null });
  const [armyTransferStack, setArmyTransferStack] = useState(null);
  const [groupArmyTransferGroup, setGroupArmyTransferGroup] = useState(null);
  const [modernizeStack, setModernizeStack] = useState(null);
  const [retireStack, setRetireStack] = useState(null);
  const [conversionGroup, setConversionGroup] = useState(null);
  const { modernizationPresets, refreshModernizationPresets } = useWeaponModernizationPresets(simulationId);
  const transferStack = transferRequest.stack;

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
    setGroupModal({ ...CLOSED_GROUP_MODAL, initialDraft: createEmptyArmyGroupDraft() });
    setIsWeaponModalOpen(false);
    setTransferRequest({ stack: null, targetGroupId: null });
    setArmyTransferStack(null);
    setGroupArmyTransferGroup(null);
    setModernizeStack(null);
    setRetireStack(null);
    setConversionGroup(null);
    setModalError('');
  };

  // successMessage: tekst ili funkcija (vojska prije, vojska posle); refetchOnError osvjezava vojsku
  // kada lanac vise zahtjeva pukne na pola (REQ-SW-485).
  const runArmyMutation = async (runner, options = {}) => {
    const { closeModals = true, useModalError = true, refreshSimulation = false, successMessage = null, refetchOnError = false } = options;
    const previousArmy = army;

    try {
      setIsSaving(true);
      clearNotice();
      const updatedArmy = await runner();
      setArmy(updatedArmy);

      if (refreshSimulation) {
        try {
          setSimulation(await fetchSimulationById(simulationId));
        } catch (_refreshError) {
          // Operacija je uspesna; prikaz budzeta ostaje na poslednjem poznatom stanju ako osvezavanje ne uspe.
        }
      }

      if (closeModals) {
        closeAllModals();
      }

      const message = typeof successMessage === 'function' ? successMessage(previousArmy, updatedArmy) : successMessage;
      if (message) showNotice('success', message);
    } catch (saveError) {
      if (useModalError) {
        setModalError(saveError.message);
      } else {
        showNotice('error', saveError.message);
      }

      if (refetchOnError) {
        try {
          setArmy(await fetchSimulationArmyById(simulationId, armyId));
        } catch (_refetchError) {
          // Prikaz ostaje na poslednjem poznatom stanju.
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const mutationHandlers = resolveArmyMutationHandlers({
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
    ...mutationHandlers,
    army,
    armyTransferStack,
    clearNotice,
    closeAllModals,
    conversionGroup,
    error,
    groupArmyTransferGroup,
    groupModal,
    groupNameById,
    isLoading,
    isSaving,
    isWeaponModalOpen,
    modalError,
    modernizationPresets,
    modernizeStack,
    notice,
    parentGroupOptions,
    reload,
    retireStack,
    setArmyTransferStack,
    setGroupArmyTransferGroup,
    setGroupModal,
    setIsWeaponModalOpen,
    setModalError,
    setConversionGroup,
    setModernizeStack: openModernizeStack,
    setRetireStack,
    setTransferRequest,
    simulation,
    transferStack,
    transferTargetGroupId: transferRequest.targetGroupId
  };
}

export default useSimulationArmyDetails;
