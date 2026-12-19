import { useState } from 'react';
import { annexContract, cancelContract, prepayContract } from '../api/simulationProcurementApi';
import { useConfirm } from '../components/ui';
import { describeContractCancel } from '../utils/destructiveConfirmUi';

// Akcije kupca nad ugovorom: ranija uplata, aneks i otkaz ostatka (REQ-SW-164).
function useContractActions(simulationId, onChanged) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const confirm = useConfirm();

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

  // Potvrda igre (REQ-SW-1198): odustajanje ne šalje zahtjev i vraća fokus na dugme.
  const cancel = async (contract) => {
    if (isBusy || !(await confirm(describeContractCancel(contract)))) return;
    await runAction(() => cancelContract(simulationId, contract.id), `Ostatak ugovora #${contract.id} je otkazan.`);
  };

  return { isBusy, error, message, prepay, annex, cancel };
}

export default useContractActions;
