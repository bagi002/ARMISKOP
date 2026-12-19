import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { createSimulationState, deleteSimulationState, fetchSimulationById, updateSimulationState } from '../api/simulationsApi';
import LoadFailureState from '../components/LoadFailureState';
import SimulationStatesView from '../components/SimulationStatesView';
import useRetryableRecord from '../hooks/useRetryableRecord';
import { validateStateDraft } from '../utils/simulationStatesUi';
import { GameButton, LoadingState } from '../components/ui';

function SimulationStatesPage() {
  const { simulationId } = useParams();
  const { record: simulation, error, isLoading, reload, setRecord: setSimulation } = useRetryableRecord(() => fetchSimulationById(simulationId), simulationId);
  const [searchParams, setSearchParams] = useSearchParams();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [stateToEdit, setStateToEdit] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [modalError, setModalError] = useState('');
  const createMemberOptions = useMemo(
    () => (simulation?.states ? simulation.states.filter((state) => !state.isConfederation && !state.confederationId) : []),
    [simulation]
  );

  const editMemberOptions = useMemo(() => {
    if (!simulation?.states || !stateToEdit?.isConfederation) {
      return [];
    }
    return simulation.states.filter(
      (state) => !state.isConfederation && (!state.confederationId || state.confederationId === stateToEdit.id)
    );
  }, [simulation, stateToEdit]);

  const closeAllModals = () => {
    setIsCreateModalOpen(false);
    setStateToEdit(null);
    setModalError('');
    setIsDeleting(false);
  };

  const handleCreateSubmit = async (draft) => {
    const validationError = validateStateDraft(draft, { mode: 'create' });
    if (validationError) {
      setModalError(validationError);
      return;
    }
    try {
      setIsSaving(true);
      const response = await createSimulationState(simulationId, draft);
      setSimulation(response);
      closeAllModals();
    } catch (saveError) {
      setModalError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditSubmit = async (draft) => {
    if (!stateToEdit) {
      return;
    }
    const validationError = validateStateDraft(draft, { mode: 'edit', editedState: stateToEdit });
    if (validationError) {
      setModalError(validationError);
      return;
    }
    try {
      setIsSaving(true);
      const response = await updateSimulationState(simulationId, stateToEdit.id, draft);
      setSimulation(response);
      closeAllModals();
    } catch (saveError) {
      setModalError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!stateToEdit) {
      return;
    }
    const isConfirmed = globalThis.confirm(
      `Obriši državu "${stateToEdit.name}"?\n\nDozvoljeno je samo ako država nema vojske i nema teritorije.`
    );
    if (!isConfirmed) {
      return;
    }
    try {
      setIsDeleting(true);
      const response = await deleteSimulationState(simulationId, stateToEdit.id);
      setSimulation(response);
      closeAllModals();
    } catch (deleteError) {
      setModalError(deleteError.message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (error) {
    return <LoadFailureState error={error} texts={{ failed: { title: 'Države nisu učitane' } }} onRetry={reload} isRetrying={isLoading}
      action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />;
  }
  if (!simulation) return <LoadingState message="Učitavanje država…" />;

  return (
    <SimulationStatesView
      simulation={simulation}
      simulationId={simulationId}
      searchParams={searchParams}
      setSearchParams={setSearchParams}
      isCreateModalOpen={isCreateModalOpen}
      stateToEdit={stateToEdit}
      createMemberOptions={createMemberOptions}
      editMemberOptions={editMemberOptions}
      isSaving={isSaving}
      isDeleting={isDeleting}
      modalError={modalError}
      onOpenCreate={() => {
        setModalError('');
        setStateToEdit(null);
        setIsCreateModalOpen(true);
      }}
      onCloseModals={closeAllModals}
      onStateSelect={(state) => {
        setModalError('');
        setIsCreateModalOpen(false);
        setStateToEdit(state);
      }}
      onCreateSubmit={handleCreateSubmit}
      onEditSubmit={handleEditSubmit}
      onDeleteSubmit={handleDeleteSubmit}
      onSimulationChange={setSimulation}
    />
  );
}

export default SimulationStatesPage;
