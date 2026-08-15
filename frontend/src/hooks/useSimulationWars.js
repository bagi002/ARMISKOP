import { useCallback, useEffect, useMemo, useState } from 'react';
import { createSimulationWar, fetchSimulationWars } from '../api/simulationWarsApi';
import { filterAndSortWars, validateWarDraft } from '../utils/simulationWarsUi';

function useSimulationWars(simulationId) {
  const [snapshot, setSnapshot] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState('start');
  const [sortDirection, setSortDirection] = useState('desc');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);
    setError('');

    fetchSimulationWars(simulationId)
      .then((data) => {
        if (!isCancelled) {
          setSnapshot(data);
        }
      })
      .catch((loadError) => {
        if (!isCancelled) {
          setError(loadError.message);
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [simulationId]);

  const visibleWars = useMemo(
    () => filterAndSortWars(snapshot?.wars ?? [], { activeTab, searchTerm, sortKey, sortDirection }),
    [activeTab, searchTerm, snapshot?.wars, sortDirection, sortKey]
  );

  const createWar = useCallback(
    async (draft) => {
      const validationError = validateWarDraft(draft);

      if (validationError) {
        setModalError(validationError);
        return;
      }

      try {
        setIsSaving(true);
        setModalError('');
        setSnapshot(await createSimulationWar(simulationId, draft));
        setActiveTab('active');
        setIsCreateOpen(false);
      } catch (saveError) {
        setModalError(saveError.message);
      } finally {
        setIsSaving(false);
      }
    },
    [simulationId]
  );

  return {
    snapshot,
    isLoading,
    error,
    visibleWars,
    controls: { activeTab, searchTerm, sortKey, sortDirection },
    modal: { isOpen: isCreateOpen, isSaving, error: modalError },
    actions: {
      openCreate: () => {
        setModalError('');
        setIsCreateOpen(true);
      },
      closeCreate: () => {
        if (!isSaving) {
          setIsCreateOpen(false);
        }
      },
      createWar,
      setActiveTab,
      setSearchTerm,
      setSort: (value) => {
        const [nextSortKey, nextSortDirection] = value.split(':');
        setSortKey(nextSortKey);
        setSortDirection(nextSortDirection);
      }
    }
  };
}

export default useSimulationWars;
