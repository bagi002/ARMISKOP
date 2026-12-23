import { useEffect, useRef, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

const playableStates = (simulation) => (simulation?.states ?? []).filter((state) => !state.isUnEntity);
const pickTurn = (editions, preferred) => (editions.some((entry) => entry.turnNumber === preferred) ? preferred : editions[0]?.turnNumber ?? null);

// Podaci arhive hronike (REQ-SW-242, REQ-SW-1081): države i godine za filtere, filtrirana izdanja i izabrano izdanje.
// Greška arhive i greška izdanja su odvojene i imaju svoj ponovni pokušaj.
// Izdanje iz adrese (?turn=) je izričit izbor i ostaje i van filtera (isOutsideFilter); automatski izbor prati
// rezultate: ostaje dok je među njima, a inače prelazi na prvi rezultat ili nestaje (REQ-SW-1196).
function useChronicleArchive(simulationId, filters, requestedTurn, rememberedTurn = null) {
  const { q, category, stateId, year } = filters;
  const filterKey = JSON.stringify([q, category, stateId, year]);
  // Povratak u istom potezu odmah prikazuje isti spisak i izdanje (REQ-SW-1420).
  const [known] = useState(() => readScreenRecord(screenRecords.chronicleArchive(simulationId, q, category, stateId, year))?.editions ?? null);
  const [editions, setEditions] = useState(known);
  const [years, setYears] = useState([]);
  const [states, setStates] = useState(() => playableStates(readScreenRecord(screenRecords.simulation(simulationId))));
  const [fallbackTurn, setFallbackTurn] = useState(() => (known ? pickTurn(known, rememberedTurn) : null));
  const initialAutoTurn = useRef(rememberedTurn);
  const [loadedKey, setLoadedKey] = useState(known ? filterKey : null);
  const [loadedEdition, setEdition] = useState(null);
  const [archiveError, setArchiveError] = useState('');
  const [editionError, setEditionError] = useState('');
  const [archiveAttempt, setArchiveAttempt] = useState(0);
  const [editionAttempt, setEditionAttempt] = useState(0);
  const selectedTurn = requestedTurn ?? fallbackTurn;
  const edition = loadedEdition?.turnNumber === selectedTurn || selectedTurn === null
    ? loadedEdition : readScreenRecord(screenRecords.chronicleEdition(simulationId, selectedTurn));
  const isArchiveRefreshing = editions !== null && loadedKey !== filterKey && !archiveError;
  const isOutsideFilter = requestedTurn !== null && editions !== null && loadedKey === filterKey
    && !editions.some((entry) => entry.turnNumber === requestedTurn);

  useEffect(() => {
    loadScreenRecord(screenRecords.simulation(simulationId), { recent: true })
      .then((simulation) => setStates(playableStates(simulation)))
      .catch(() => setStates([]));
    loadScreenRecord(screenRecords.chronicleArchive(simulationId, '', '', '', ''), { recent: true })
      .then((record) => setYears([...new Set(record.editions.map((entry) => entry.year))]))
      .catch(() => setYears([]));
  }, [simulationId]);

  useEffect(() => {
    let isActive = true;
    const timer = setTimeout(() => {
      loadScreenRecord(screenRecords.chronicleArchive(simulationId, q, category, stateId, year), { recent: archiveAttempt === 0 })
        .then((record) => {
          if (!isActive) return;
          setArchiveError('');
          setEditions(record.editions);
          setLoadedKey(JSON.stringify([q, category, stateId, year]));
          const candidate = initialAutoTurn.current;
          initialAutoTurn.current = null;
          setFallbackTurn((current) => pickTurn(record.editions, current ?? candidate));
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
    loadScreenRecord(screenRecords.chronicleEdition(simulationId, selectedTurn), { recent: editionAttempt === 0 })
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
