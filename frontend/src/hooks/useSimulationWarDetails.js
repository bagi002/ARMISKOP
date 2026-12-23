import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { resolveWarDetailTab } from '../utils/warDeskUi';
import { answerPeaceNegotiation, proposeUprisingMediation } from '../api/simulationPeaceNegotiationApi';
import {
  addSimulationWarParticipants,
  createSimulationPeaceAgreement,
  updateSimulationWar
} from '../api/simulationWarsApi';
import { announceProposal } from '../utils/multiplayerSeat';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

const closedModalState = { name: null, error: '', conflictCode: null };

function useSimulationWarDetails(simulationId, warId, { usesSeats, desk }) {
  const { record: detail, setRecord: setDetail, loadRecord } = useScreenRecord(screenRecords.war(simulationId, warId));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const activeTab = resolveWarDetailTab(params.get('tab'), { usesSeats, completed: desk && detail?.war?.status === 'completed' });
  const setActiveTab = useCallback((tab) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('tab', tab);
    return next;
  }, { replace: true }), [setParams]);
  const [modal, setModal] = useState(closedModalState);
  const [isSaving, setIsSaving] = useState(false);
  // Pregovori o miru (REQ-SW-609): nova ponuda ili kontra-ponuda osvjezava tab "Pregovori".
  const [negotiationsVersion, setNegotiationsVersion] = useState(0);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      setDetail(await loadRecord());
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [loadRecord, setDetail]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runMutation = useCallback(async (mutation) => {
    setIsSaving(true);
    setModal((currentModal) => ({ ...currentModal, error: '', conflictCode: null }));

    try {
      const updatedDetail = await mutation();
      if (updatedDetail?.pendingConsent) {
        if (updatedDetail.negotiation) {
          const name = updatedDetail.negotiation.rounds?.at(-1)?.body?.name ?? '';
          announceProposal({ summary: `Ponuda mira "${name}"` });
          setNegotiationsVersion((version) => version + 1);
          setActiveTab('negotiations');
        } else {
          announceProposal(updatedDetail.proposal);
        }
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
  }, [setActiveTab, setDetail]);

  const actions = {
    reload: loadDetail,
    setActiveTab,
    openModal: (name, extra = {}) => setModal({ name, error: '', conflictCode: null, ...extra }),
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
      ),
    mediateUprising: () => runMutation(() => proposeUprisingMediation(simulationId, warId)),
    // Kontra-ponuda u pregovoru (REQ-SW-609): nova runda sa izmijenjenim uslovima.
    counterPeace: (negotiationId, payload) =>
      runMutation(async () => {
        const list = await answerPeaceNegotiation(simulationId, warId, negotiationId, 'counter', payload);
        return { pendingConsent: true, negotiation: list.find((entry) => entry.id === negotiationId) };
      })
  };

  return { detail, isLoading, error, activeTab, modal, isSaving, actions, negotiationsVersion };
}

export default useSimulationWarDetails;
