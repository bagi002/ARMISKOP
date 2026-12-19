import { useCallback, useEffect, useState } from 'react';
import { fetchSimulations } from '../api/simulationsApi';
import { readLastSimulationId, summarizeContinueState } from '../utils/continueSimulationUi';

const LOADING = Object.freeze({ simulation: null, pausedCount: 0, totalCount: 0, isLoading: true, error: '' });

// Stanje glavnog menija iz postojeće liste partija (REQ-SW-569, REQ-SW-959): partija za "Nastavi",
// broj pauziranih GM partija i greška učitavanja (tada nema "Nastavi", a panel nudi ponovni pokušaj i biblioteku).
function useContinueSimulation() {
  const [state, setState] = useState(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;
    fetchSimulations()
      .then((list) => {
        if (isActive) setState({ ...summarizeContinueState(list, readLastSimulationId()), isLoading: false, isRetrying: false, error: '' });
      })
      .catch((loadError) => {
        if (isActive) setState({ ...LOADING, isLoading: false, isRetrying: false, error: loadError?.message || 'Spisak partija nije dostupan.' });
      });
    return () => {
      isActive = false;
    };
  }, [attempt]);

  // Ponovni pokušaj ne sklanja meni: panel greške samo pokazuje da je pokušaj u toku.
  const reload = useCallback(() => {
    setState((current) => ({ ...current, isRetrying: true }));
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, reload };
}

export default useContinueSimulation;
