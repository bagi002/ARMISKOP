import { useEffect, useMemo, useState } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createSimulationArmy, fetchSimulationById } from '../api/simulationsApi';
import SimulationArmiesView from '../components/SimulationArmiesView';
import { initialArmiesSortConfig, resolveArmiesSortableValue, validateArmyDraft } from '../utils/simulationArmiesUi';

function SimulationArmiesPage() {
  const navigate = useNavigate();
  const multiplayer = useMultiplayer();
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortConfig, setSortConfig] = useState(initialArmiesSortConfig);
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

  const sortedArmies = useMemo(() => {
    const armies = simulation?.armies ?? [];

    return [...armies].sort((left, right) => {
      const leftValue = resolveArmiesSortableValue(left, sortConfig.key);
      const rightValue = resolveArmiesSortableValue(right, sortConfig.key);

      if (typeof leftValue === 'string' || typeof rightValue === 'string') {
        const comparison = String(leftValue ?? '').localeCompare(String(rightValue ?? ''), 'sr', { sensitivity: 'base' });
        return sortConfig.direction === 'asc' ? comparison : -comparison;
      }

      const comparison = Number(leftValue ?? 0) - Number(rightValue ?? 0);
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    });
  }, [simulation, sortConfig]);

  const handleSortChange = (columnKey) => {
    setSortConfig((previous) => {
      if (previous.key === columnKey) {
        return {
          key: columnKey,
          direction: previous.direction === 'asc' ? 'desc' : 'asc'
        };
      }

      return {
        key: columnKey,
        direction: 'asc'
      };
    });
  };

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

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje vojski u simulaciji...</p>
      </section>
    );
  }

  if (error || !simulation) {
    return (
      <section className="panel-card">
        <h1>Vojske nisu dostupne</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">
          Nazad na pocetnu simulacije
        </Link>
      </section>
    );
  }

  return (
    <SimulationArmiesView
      simulation={simulation}
      simulationId={simulationId}
      armies={sortedArmies}
      sortConfig={sortConfig}
      isCreateModalOpen={isCreateModalOpen}
      isSaving={isSaving}
      modalError={modalError}
      onSortChange={handleSortChange}
      onArmySelect={(army) => (multiplayer.ownsState(army.stateId) ? navigate(`/simulations/${simulationId}/armies/${army.id}`) : null)}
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
