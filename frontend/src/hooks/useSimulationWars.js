import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createSimulationWar } from '../api/simulationWarsApi';
import { screenRecords } from '../utils/screenRecords';
import { filterAndSortWars, validateWarDraft } from '../utils/simulationWarsUi';
import { resolveWarSort } from '../utils/warDeskUi';
import { isMyWar, markMyWars, resolveDefaultWarTab, resolveWarHubTab, scopeWars } from '../utils/warHubUi';
import useScreenRecord from './useScreenRecord';

// Ratni hub (REQ-SW-610): tab je u URL-u (?tab=active|peace|completed); podrazumijevano svi ratovi, "moji ratovi" je izbor igraca.
function useSimulationWars(simulationId, { usesSeats = false, ownedStateIds = new Set(), hasThreats = false } = {}) {
  const { record: snapshot, setRecord: setSnapshot, loadRecord } = useScreenRecord(screenRecords.wars(simulationId));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultTab = resolveDefaultWarTab(snapshot?.wars, { hasThreats });
  const activeTab = resolveWarHubTab(searchParams.get('tab'), { hasThreats, fallback: defaultTab });
  const setActiveTab = useCallback((tab) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    if (tab === defaultTab) next.delete('tab');
    else next.set('tab', tab);
    return next;
  }, { replace: true }), [defaultTab, setSearchParams]);
  const mineOnly = usesSeats && searchParams.get('mine') === '1';
  const searchTerm = searchParams.get('q') ?? '';
  const { sortKey, sortDirection } = resolveWarSort(searchParams.get('sort'));
  const updateFilter = (key, value) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  // Ponovni pokušaj posle greške (REQ-SW-958): novi ključ ponovo pokreće učitavanje.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);
    setError('');

    loadRecord()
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
  }, [loadRecord, reloadKey, setSnapshot]);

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
    [setActiveTab, setSnapshot, simulationId]
  );

  return {
    snapshot,
    isLoading,
    error,
    visibleWars,
    scopedWars,
    controls: { activeTab, searchTerm, sortKey, sortDirection, mineOnly, usesSeats, ownsWar: (war) => isMyWar(war, ownedStateIds) },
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
      setMineOnly: (value) => updateFilter('mine', value ? '1' : null),
      setSearchTerm: (value) => updateFilter('q', value),
      setSort: (value) => updateFilter('sort', value)
    }
  };
}

export default useSimulationWars;
