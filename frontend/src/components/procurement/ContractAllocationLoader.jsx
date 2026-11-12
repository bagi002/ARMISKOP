import { useEffect, useState } from 'react';
import { fetchSimulationArmyById } from '../../api/simulationsApi';
import ArmyContractAllocation from '../ArmyContractAllocation';

// Raspored posle potpisa kada grupe vojske nisu ucitane (market stranica, REQ-SW-205).
function ContractAllocationLoader({ simulationId, contract, variant = 'inline', onDone, onLater }) {
  const [groups, setGroups] = useState(null);
  const [isDone, setIsDone] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isActive = true;
    setGroups(null);
    fetchSimulationArmyById(simulationId, contract.armyId)
      .then((army) => { if (isActive) setGroups(army?.groups ?? []); })
      .catch((error) => { if (isActive) setLoadError(error.message); });
    return () => { isActive = false; };
  }, [simulationId, contract.armyId]);

  if (isDone) return <p className="form-message success">Raspored je sacuvan; isporuke idu u izabrane jedinice.</p>;
  if (loadError) return <p className="form-message error">{loadError}</p>;
  if (!groups) return <p className="muted-text">Ucitavanje jedinica vojske...</p>;
  return (
    <ArmyContractAllocation simulationId={simulationId} contract={contract} groups={groups} variant={variant}
      onDone={() => (onDone ? onDone() : setIsDone(true))} onLater={onLater} />
  );
}

export default ContractAllocationLoader;
