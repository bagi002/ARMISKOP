import { useEffect, useState } from 'react';
import { fetchSimulationArmyById } from '../api/simulationsApi';
import { summarizeArmyCardDetail } from '../utils/stateSectionDetailsUi';

// Popuna i angazovanja iz postojeceg API-ja vojske; ne ucitava tudje vojske.
// Do cetiri paralelna zahtjeva, greska jedne kartice ne skriva ostale.
function useStateArmyDetails(simulationId, armies, ownsArmy) {
  const [details, setDetails] = useState({});
  useEffect(() => {
    let active = true;
    const queue = armies.filter((army) => ownsArmy(army.id));
    let index = 0;
    setDetails({});
    async function worker() {
      while (active && index < queue.length) {
        const army = queue[index++];
        try {
          const record = await fetchSimulationArmyById(simulationId, army.id);
          if (active) setDetails((current) => ({ ...current, [army.id]: summarizeArmyCardDetail(record) }));
        } catch (error) {
          if (active) setDetails((current) => ({ ...current, [army.id]: { error: error.message } }));
        }
      }
    }
    for (let slot = 0; slot < Math.min(4, queue.length); slot += 1) worker();
    return () => { active = false; };
  }, [simulationId, armies, ownsArmy]);
  return details;
}

export default useStateArmyDetails;
