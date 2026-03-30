import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createSimulationMarketWeapon, fetchSimulationById } from '../api/simulationsApi';
import SimulationMarketView from '../components/SimulationMarketView';
import { initialMarketSortConfig, resolveMarketSortableValue, validateMarketWeaponDraft } from '../utils/simulationMarketUi';

function SimulationMarketPage() {
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortConfig, setSortConfig] = useState(initialMarketSortConfig);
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

  const visibleWeapons = useMemo(() => {
    const marketWeapons = simulation?.marketWeapons ?? [];
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();

    const searchFilteredWeapons = normalizedSearchTerm
      ? marketWeapons.filter((weapon) => {
          const searchableText = `${weapon.name} ${weapon.categoryLabel ?? weapon.category}`.toLowerCase();
          return searchableText.includes(normalizedSearchTerm);
        })
      : marketWeapons;

    const categoryFilteredWeapons =
      categoryFilter === 'all'
        ? searchFilteredWeapons
        : searchFilteredWeapons.filter((weapon) => weapon.category === categoryFilter);

    return [...categoryFilteredWeapons].sort((left, right) => {
      const leftValue = resolveMarketSortableValue(left, sortConfig.key);
      const rightValue = resolveMarketSortableValue(right, sortConfig.key);

      if (typeof leftValue === 'string' || typeof rightValue === 'string') {
        const comparison = String(leftValue ?? '').localeCompare(String(rightValue ?? ''), 'sr', { sensitivity: 'base' });
        return sortConfig.direction === 'asc' ? comparison : -comparison;
      }

      const comparison = Number(leftValue ?? 0) - Number(rightValue ?? 0);
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    });
  }, [categoryFilter, searchTerm, simulation, sortConfig]);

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
    const validationError = validateMarketWeaponDraft(draft);

    if (validationError) {
      setModalError(validationError);
      return;
    }

    try {
      setIsSaving(true);
      const response = await createSimulationMarketWeapon(simulationId, draft);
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
        <p className="muted-text">Ucitavanje vojnog marketa...</p>
      </section>
    );
  }

  if (error || !simulation) {
    return (
      <section className="panel-card">
        <h1>Vojni market nije dostupan</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">
          Nazad na pocetnu simulacije
        </Link>
      </section>
    );
  }

  return (
    <SimulationMarketView
      simulation={simulation}
      simulationId={simulationId}
      weapons={visibleWeapons}
      totalWeaponCount={simulation.marketWeapons?.length ?? 0}
      searchTerm={searchTerm}
      categoryFilter={categoryFilter}
      sortConfig={sortConfig}
      isCreateModalOpen={isCreateModalOpen}
      isSaving={isSaving}
      modalError={modalError}
      onSearchChange={setSearchTerm}
      onCategoryFilterChange={setCategoryFilter}
      onSortChange={handleSortChange}
      onOpenCreate={() => {
        setModalError('');
        setIsCreateModalOpen(true);
      }}
      onCloseCreate={closeCreateModal}
      onCreateSubmit={handleCreateSubmit}
    />
  );
}

export default SimulationMarketPage;
