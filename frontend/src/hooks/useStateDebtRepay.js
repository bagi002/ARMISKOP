import { useState } from 'react';
import { repayStateDebt } from '../api/simulationStateFinanceApi';
import { formatEur } from '../utils/cityEconomyUi';
import { useConfirm, useToast } from '../components/ui';

// Prijevremena otplata ostatka duga iz spoljne kase (REQ-SW-429), uz potvrdu.
function useStateDebtRepay({ simulationId, stateId, onChanged }) {
  const [busyKey, setBusyKey] = useState('');
  const confirm = useConfirm();
  const { notify } = useToast();
  const repay = async (row) => {
    const approved = await confirm({
      title: 'Prijevremena otplata', message: `Otplatiti odmah ostatak ${formatEur(row.remainingAmount)} iz spoljne kase?`, confirmLabel: 'Otplati'
    });
    if (!approved) return;
    setBusyKey(`${row.kind}-${row.id}`);
    try {
      await repayStateDebt(simulationId, stateId, { kind: row.kind, id: row.id });
      notify({ tone: 'green', title: 'Dug otplaćen', message: formatEur(row.remainingAmount) });
      await onChanged?.();
    } catch (error) {
      notify({ tone: 'red', title: 'Otplata nije uspjela', message: error.message });
    } finally {
      setBusyKey('');
    }
  };
  return { busyKey, repay };
}

export default useStateDebtRepay;
