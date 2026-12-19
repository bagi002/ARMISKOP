import { useState } from 'react';
import { annexContract, cancelContract, prepayContract } from '../api/simulationProcurementApi';

// Akcije kupca nad ugovorom: ranija uplata, aneks i otkaz ostatka (REQ-SW-164).
function useContractActions(simulationId, onChanged) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const runAction = async (action, successMessage) => {
    try {
      setIsBusy(true);
      setError('');
      setMessage('');
      await action();
      setMessage(successMessage);
      await onChanged?.();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setIsBusy(false);
    }
  };

  const prepay = (contract, payAll) => runAction(
    () => prepayContract(simulationId, contract.id, payAll),
    payAll ? `Sve rate ugovora #${contract.id} su uplaćene.` : `Sljedeća rata ugovora #${contract.id} je uplaćena.`
  );

  const annex = (contract, shiftTurns) => runAction(
    () => annexContract(simulationId, contract.id, shiftTurns),
    `Aneks ugovora #${contract.id}: preostale serije i rate pomjerene za ${shiftTurns} ${shiftTurns === 1 ? 'potez' : 'poteza'}.`
  );

  const cancel = (contract) => {
    const open = contract.batches.filter((batch) => ['pending', 'ready'].includes(batch.status));
    const fee = open.reduce((sum, batch) => sum + batch.quantity * batch.unitPrice, 0) * 0.1;
    if (!globalThis.confirm(`Otkazati ostatak ugovora #${contract.id}? Predata oprema ostaje. Firma vraća plaćeno a nepredato, umanjeno za naknadu za otkaz (10% nepredate vrijednosti, oko ${Math.round(fee).toLocaleString('sr-RS')} EUR, najviše koliko je plaćeno).`)) return;
    runAction(() => cancelContract(simulationId, contract.id), `Ostatak ugovora #${contract.id} je otkazan.`);
  };

  return { isBusy, error, message, prepay, annex, cancel };
}

export default useContractActions;
