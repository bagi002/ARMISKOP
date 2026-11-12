import { useCallback, useEffect, useState } from 'react';
import {
  addSimulationWarParticipants,
  createSimulationPeaceAgreement,
  fetchSimulationWarDetail,
  updateSimulationWar
} from '../api/simulationWarsApi';
import { announceProposal } from '../utils/multiplayerSeat';

const closedModalState = { name: null, error: '', conflictCode: null };

function useSimulationWarDetails(simulationId, warId) {
  const [detail, setDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [modal, setModal] = useState(closedModalState);
  const [isSaving, setIsSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      setDetail(await fetchSimulationWarDetail(simulationId, warId));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, warId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runMutation = useCallback(async (mutation) => {
    setIsSaving(true);
    setModal((currentModal) => ({ ...currentModal, error: '', conflictCode: null }));

    try {
      const updatedDetail = await mutation();
      if (updatedDetail?.pendingConsent) {
        announceProposal(updatedDetail.proposal);
        setModal(closedModalState);
        return updatedDetail;
      }
      setDetail(updatedDetail);
      setModal(closedModalState);
      return updatedDetail;
    } catch (mutationError) {
      setModal((currentModal) => ({
        ...currentModal,
        error: mutationError.message,
        conflictCode: mutationError.code ?? null
      }));
      return null;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const actions = {
    reload: loadDetail,
    setActiveTab,
    openModal: (name) => setModal({ name, error: '', conflictCode: null }),
    closeModal: () => {
      if (!isSaving) {
        setModal(closedModalState);
      }
    },
    updateWar: (payload) =>
      runMutation(() => updateSimulationWar(simulationId, warId, { ...payload, expectedVersion: detail?.war.version })),
    addParticipants: (payload) =>
      runMutation(() =>
        addSimulationWarParticipants(simulationId, warId, { ...payload, expectedVersion: detail?.war.version })
      ),
    signPeaceAgreement: (payload) =>
      runMutation(() =>
        createSimulationPeaceAgreement(simulationId, warId, { ...payload, expectedVersion: detail?.war.version })
      )
  };

  return { detail, isLoading, error, activeTab, modal, isSaving, actions };
}

export default useSimulationWarDetails;
