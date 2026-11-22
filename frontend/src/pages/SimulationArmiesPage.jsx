import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EmptyState, LoadingState, GameButton } from '../components/ui';
import { createSimulationArmy, fetchSimulationById } from '../api/simulationsApi';
import SimulationArmiesView from '../components/SimulationArmiesView';
import { validateArmyDraft } from '../utils/simulationArmiesUi';

function SimulationArmiesPage() {
  const navigate = useNavigate();
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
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

  // Boja drzave za kolonu "Drzava"; sortiranje radi DataTable (REQ-SW-588).
  const armies = useMemo(() => {
    const colors = new Map((simulation?.states ?? []).map((state) => [Number(state.id), state.color]));
    return (simulation?.armies ?? []).map((army) => ({ ...army, stateColor: colors.get(Number(army.stateId)) ?? null }));
  }, [simulation]);

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setModalError('');
  };

  const handleCreateSubmit = async (draft) => {
    const validationError = validateArmyDraft(draft, simulation?.armies ?? []);

    if (validationError) {
      setModalError(validationError);
      return;
    }

    try {
      setIsSaving(true);
      const response = await createSimulationArmy(simulationId, draft);
      setSimulation(response);
      closeCreateModal();
    } catch (saveError) {
      setModalError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingState message="Ucitavanje vojski..." />;

  if (error || !simulation) {
    return (
      <EmptyState title="Vojske nisu dostupne" message={error || 'Doslo je do greske prilikom ucitavanja podataka.'}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

  return (
    <SimulationArmiesView
      simulation={simulation}
      armies={armies}
      isCreateModalOpen={isCreateModalOpen}
      isSaving={isSaving}
      modalError={modalError}
      onArmyOpen={(army) => navigate(`/simulations/${simulationId}/armies/${army.id}`)}
      onOpenCreate={() => {
        setModalError('');
        setIsCreateModalOpen(true);
      }}
      onCloseCreate={closeCreateModal}
      onCreateSubmit={handleCreateSubmit}
    />
  );
}

export default SimulationArmiesPage;
