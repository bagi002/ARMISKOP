import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createSimulationWar, fetchSimulationWars } from '../api/simulationWarsApi';
import { filterAndSortWars, validateWarDraft } from '../utils/simulationWarsUi';
import { markMyWars, resolveWarHubTab, scopeWars } from '../utils/warHubUi';

// Ratni hub (REQ-SW-610): tab je u URL-u (?tab=active|peace|completed); podrazumijevano svi ratovi, "moji ratovi" je izbor igraca.
function useSimulationWars(simulationId, { usesSeats = false, ownedStateIds = new Set() } = {}) {
  const [snapshot, setSnapshot] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = resolveWarHubTab(searchParams.get('tab'));
  const setActiveTab = useCallback((tab) => setSearchParams((current) => {
    const next = new URLSearchParams();
    if (tab !== 'active') next.set('tab', tab);
    if (current.get('mine') === '1') next.set('mine', '1');
    return next;
  }, { replace: true }), [setSearchParams]);
  const mineOnly = usesSeats && searchParams.get('mine') === '1';
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState('start');
  const [sortDirection, setSortDirection] = useState('desc');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  // Ponovni pokušaj posle greške (REQ-SW-958): novi ključ ponovo pokreće učitavanje.
  const [reloadKey, setReloadKey] = useState(0);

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
  }, [simulationId, reloadKey]);

  const ownedKey = [...ownedStateIds].sort().join(',');
  const scopedWars = useMemo(
    () => {
      const owned = new Set(ownedKey ? ownedKey.split(',').map(Number) : []);
      return markMyWars(scopeWars(snapshot?.wars ?? [], { mineOnly, ownedStateIds: owned }), owned);
    },
    [mineOnly, ownedKey, snapshot?.wars]
  );
  const visibleWars = useMemo(
    () => filterAndSortWars(scopedWars, { activeTab, searchTerm, sortKey, sortDirection }),
    [activeTab, scopedWars, searchTerm, sortDirection, sortKey]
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
    [setActiveTab, simulationId]
  );

  return {
    snapshot,
    isLoading,
    error,
    visibleWars,
    scopedWars,
    controls: { activeTab, searchTerm, sortKey, sortDirection, mineOnly, usesSeats },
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
      reload: () => setReloadKey((key) => key + 1),
      setActiveTab,
      setMineOnly: (value) => setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('mine', '1');
        else next.delete('mine');
        return next;
      }, { replace: true }),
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
