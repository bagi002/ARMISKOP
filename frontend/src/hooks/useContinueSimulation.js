import { useEffect, useState } from 'react';
import { fetchSimulations } from '../api/simulationsApi';
import { pickContinueSimulation, readLastSimulationId } from '../utils/continueSimulationUi';

// Partija za "Nastavi" u glavnom meniju; greska ili prazna lista znace da nastavka nema (REQ-SW-569).
function useContinueSimulation() {
  const [state, setState] = useState({ simulation: null, isLoading: true });

  useEffect(() => {
    let isActive = true;
    fetchSimulations()
      .then((list) => {
        if (isActive) setState({ simulation: pickContinueSimulation(list, readLastSimulationId()), isLoading: false });
      })
      .catch(() => {
        if (isActive) setState({ simulation: null, isLoading: false });
      });
    return () => {
      isActive = false;
    };
  }, []);

  return state;
}

export default useContinueSimulation;
