import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useCityLink } from '../context/ConfederationViewContext';
import { MODAL_DIALOG_SELECTOR } from '../utils/drawerFocusUi';
import { buildSearchIndex } from '../utils/quickSearch/quickSearchIndex';
import { readRecentPlaces, rememberPlace, resolveRecentEntries } from '../utils/quickSearch/recentPlaces';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

const SOURCES = ['cities', 'factories', 'map', 'relations'];

const isSearchKey = (event) => (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && (event.key?.toLowerCase() === 'k' || event.code === 'KeyK');

// Ctrl+K i Cmd+K otvaraju i zatvaraju pretragu, i iz polja za kucanje (REQ-SW-1440). Preko drugog prozora, obrade poteza i
// tutorijala se ne otvara, ali ni tada taster ne ide pregledaču.
function useQuickSearchToggle({ isBlocked = false } = {}) {
  const [isOpen, setOpen] = useState(false);
  const open = useCallback(() => {
    if (!isBlocked && !document.querySelector(MODAL_DIALOG_SELECTOR)) setOpen(true);
  }, [isBlocked]);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const onKey = (event) => {
      if (!isSearchKey(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (isOpen) close();
      else open();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  }, [close, isOpen, open]);
  return { isOpen, open, close };
}

// Pamti otvorena mjesta partije dok se igrač kreće kroz nju.
function useRememberPlace(simulationId) {
  const { pathname, search } = useLocation();
  const { player, isLoading } = useMultiplayer();
  const seat = player?.id ?? null;
  useEffect(() => {
    if (!isLoading) rememberPlace(simulationId, seat, `${pathname}${search}`);
  }, [isLoading, pathname, search, seat, simulationId]);
}

// Zapisi ekrana koje igra već pamti prikazuju se odmah; ostali se dovlače pri otvaranju. Bez nekog od njih pretraga radi dalje.
function useSearchRecords(simulationId, stateId) {
  const sources = useMemo(() => SOURCES.map((name) => [name, name === 'relations' ? (stateId ? screenRecords.relations(simulationId, stateId) : null) : screenRecords[name](simulationId)])
    .filter(([, source]) => source), [simulationId, stateId]);
  const [records, setRecords] = useState(() => Object.fromEntries(sources.map(([name, source]) => [name, readScreenRecord(source)])));
  const [pendingCount, setPendingCount] = useState(sources.length);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let isActive = true;
    setPendingCount(sources.length);
    setFailed(false);
    sources.forEach(([name, source]) => loadScreenRecord(source, { recent: true })
      .then((record) => isActive && setRecords((current) => (current[name] === record ? current : { ...current, [name]: record })),
        () => isActive && name !== 'relations' && setFailed(true))
      .finally(() => isActive && setPendingCount((count) => count - 1)));
    return () => { isActive = false; };
  }, [sources]);
  return { records, isLoading: pendingCount > 0, failed };
}

function useSearchIndex({ simulationId, simulation, activeStateId, isPlay }) {
  const { pathname, search } = useLocation();
  const { ownsState, player } = useMultiplayer();
  const { canOpenCity, cityHref } = useCityLink();
  const { records, isLoading, failed } = useSearchRecords(simulationId, isPlay ? activeStateId : null);
  const entries = useMemo(() => buildSearchIndex({
    simulationId, isPlay, activeStateId, simulation, cities: records.cities?.cities, factories: records.factories?.factories, units: records.map?.units,
    neighborIds: (records.relations?.relations ?? []).filter((row) => row.isNeighbor).map((row) => row.stateId), access: { ownsState, canOpenCity, cityHref }
  }), [activeStateId, isPlay, ownsState, records, simulation, simulationId]); // eslint-disable-line react-hooks/exhaustive-deps
  const recent = useMemo(() => resolveRecentEntries(readRecentPlaces(simulationId, player?.id ?? null), entries, `${pathname}${search}`),
    [entries, pathname, player?.id, search, simulationId]);
  return { entries, recent, isLoading, failed };
}

export { isSearchKey, useQuickSearchToggle, useRememberPlace, useSearchIndex };
