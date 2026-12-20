import { useEffect, useRef, useState } from 'react';
import { fetchChronicleArchive, fetchChronicleEdition } from '../api/simulationChronicleApi';
import { fetchSimulationById } from '../api/simulationsApi';

// Podaci arhive hronike (REQ-SW-242, REQ-SW-1081): države i godine za filtere, filtrirana izdanja i izabrano izdanje.
// Greška arhive i greška izdanja su odvojene i imaju svoj ponovni pokušaj.
// Izdanje iz adrese (?turn=) je izričit izbor i ostaje i van filtera (isOutsideFilter); automatski izbor prati
// rezultate: ostaje dok je među njima, a inače prelazi na prvi rezultat ili nestaje (REQ-SW-1196).
function useChronicleArchive(simulationId, filters, requestedTurn, rememberedTurn = null) {
  const [editions, setEditions] = useState(null);
  const [years, setYears] = useState([]);
  const [states, setStates] = useState([]);
  const [fallbackTurn, setFallbackTurn] = useState(null);
  const initialAutoTurn = useRef(rememberedTurn);
  const [loadedKey, setLoadedKey] = useState(null);
  const [edition, setEdition] = useState(null);
  const [archiveError, setArchiveError] = useState('');
  const [editionError, setEditionError] = useState('');
  const [archiveAttempt, setArchiveAttempt] = useState(0);
  const [editionAttempt, setEditionAttempt] = useState(0);
  const selectedTurn = requestedTurn ?? fallbackTurn;
  const { q, category, stateId, year } = filters;
  const filterKey = JSON.stringify([q, category, stateId, year]);
  const isArchiveRefreshing = editions !== null && loadedKey !== filterKey && !archiveError;
  const isOutsideFilter = requestedTurn !== null && editions !== null && loadedKey === filterKey
    && !editions.some((entry) => entry.turnNumber === requestedTurn);

  useEffect(() => {
    fetchSimulationById(simulationId)
      .then((simulation) => setStates((simulation.states ?? []).filter((state) => !state.isUnEntity)))
      .catch(() => setStates([]));
    fetchChronicleArchive(simulationId)
      .then((record) => setYears([...new Set(record.editions.map((entry) => entry.year))]))
      .catch(() => setYears([]));
  }, [simulationId]);

  useEffect(() => {
    let isActive = true;
    const timer = setTimeout(() => {
      fetchChronicleArchive(simulationId, { q, category, stateId, year })
        .then((record) => {
          if (!isActive) return;
          setArchiveError('');
          setEditions(record.editions);
          setLoadedKey(JSON.stringify([q, category, stateId, year]));
          const candidate = initialAutoTurn.current;
          initialAutoTurn.current = null;
          setFallbackTurn((current) => {
            const preferred = current ?? candidate;
            return record.editions.some((entry) => entry.turnNumber === preferred) ? preferred : record.editions[0]?.turnNumber ?? null;
          });
        })
        .catch((loadError) => isActive && setArchiveError(loadError.message));
    }, 250);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [simulationId, q, category, stateId, year, archiveAttempt]);

  useEffect(() => {
    if (selectedTurn === null) return undefined;
    let isActive = true;
    setEditionError('');
    fetchChronicleEdition(simulationId, selectedTurn)
      .then((record) => isActive && setEdition(record))
      .catch((loadError) => isActive && setEditionError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [selectedTurn, simulationId, editionAttempt]);

  return {
    editions,
    years,
    states,
    selectedTurn,
    isArchiveRefreshing,
    isOutsideFilter,
    edition: edition?.turnNumber === selectedTurn ? edition : null,
    archiveError,
    editionError,
    retryArchive: () => setArchiveAttempt((current) => current + 1),
    retryEdition: () => setEditionAttempt((current) => current + 1)
  };
}

export default useChronicleArchive;
