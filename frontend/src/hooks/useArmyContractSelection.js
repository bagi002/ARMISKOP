import { useSearchParams } from 'react-router-dom';
import { isOpenContract } from '../utils/armyProcurementUi';

// Izabran ugovor i opseg spiska u URL-u (?contract=, ?contractScope=), da veza iz Nabavke otvori pravi ugovor (REQ-SW-1372).
function useArmyContractSelection(contracts) {
  const [params, setParams] = useSearchParams();
  const contractId = Number(params.get('contract')) || null;
  const requested = contracts.find(({ id }) => id === contractId);
  const asked = params.get('contractScope');
  const fallback = requested && !isOpenContract(requested) ? 'closed' : 'open';
  const scope = asked === 'open' || asked === 'closed' ? asked : fallback;
  const visible = contracts.filter((contract) => (scope === 'open') === isOpenContract(contract));

  const select = (nextScope, nextId = null) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('contractScope', nextScope);
    if (nextId) next.set('contract', nextId); else next.delete('contract');
    return next;
  }, { replace: true });

  return { contractId, scope, visible, selected: visible.find(({ id }) => id === contractId) ?? null, select };
}

export default useArmyContractSelection;
