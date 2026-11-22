import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createSimulationState, deleteSimulationState, fetchSimulationById, updateSimulationState } from '../api/simulationsApi';
import SimulationStatesView from '../components/SimulationStatesView';
import { initialStatesSortConfig, resolveStatesSortableValue, validateStateDraft } from '../utils/simulationStatesUi';
import { GameButton, LoadingState } from '../components/ui';

function SimulationStatesPage() {
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortConfig, setSortConfig] = useState(initialStatesSortConfig);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [stateToEdit, setStateToEdit] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [modalError, setModalError] = useState('');
  useEffect(() => {
    let isActive = true;
    async function loadSimulation() {
      try {
        const response = await fetchSimulationById(simulationId);
        if (isActive) {
          setSimulation(response);
        }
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
    loadSimulation();
    return () => {
      isActive = false;
    };
  }, [simulationId]);
  const sortedStates = useMemo(() => {
    if (!simulation?.states) {
      return [];
    }
    return [...simulation.states].sort((left, right) => {
      const leftValue = resolveStatesSortableValue(left, sortConfig.key);
      const rightValue = resolveStatesSortableValue(right, sortConfig.key);
      if (typeof leftValue === 'string' || typeof rightValue === 'string') {
        const comparison = String(leftValue ?? '').localeCompare(String(rightValue ?? ''), 'sr', { sensitivity: 'base' });
        return sortConfig.direction === 'asc' ? comparison : -comparison;
      }
      const comparison = Number(leftValue ?? 0) - Number(rightValue ?? 0);
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    });
  }, [simulation, sortConfig]);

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

  const handleSortChange = (columnKey) => {
    setSortConfig((previous) => {
      if (previous.key === columnKey) {
        return { key: columnKey, direction: previous.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key: columnKey, direction: 'asc' };
    });
  };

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
      `Obrisi drzavu "${stateToEdit.name}"?\n\nDozvoljeno je samo ako drzava nema vojske i nema teritorije.`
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

  if (isLoading) {
    return (
      <section className="panel-card">
        <LoadingState message="Ucitavanje drzava u simulaciji..." />
      </section>
    );
  }

  if (error || !simulation) {
    return (
      <section className="panel-card">
        <h1>Drzave nisu dostupne</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <GameButton variant="secondary" to={`/simulations/${simulationId}`}>
          Nazad na pocetnu simulacije
        </GameButton>
      </section>
    );
  }

  return (
    <SimulationStatesView
      simulation={simulation}
      simulationId={simulationId}
      sortedStates={sortedStates}
      sortConfig={sortConfig}
      isCreateModalOpen={isCreateModalOpen}
      stateToEdit={stateToEdit}
      createMemberOptions={createMemberOptions}
      editMemberOptions={editMemberOptions}
      isSaving={isSaving}
      isDeleting={isDeleting}
      modalError={modalError}
      onSortChange={handleSortChange}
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
