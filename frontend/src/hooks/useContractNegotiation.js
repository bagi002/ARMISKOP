import { useState } from 'react';
import {
  cancelContractNegotiation,
  counterContractOffer,
  requestContractOffer,
  signContractOffer
} from '../api/simulationProcurementApi';

// Tok jednog pregovora (REQ-SW-161, REQ-SW-162): zahtev -> varijante -> kontraponuda -> potpis ili odustajanje.
function useContractNegotiation(simulationId, { onChanged, initialNegotiation = null } = {}) {
  const [negotiation, setNegotiation] = useState(initialNegotiation);
  const [signedContract, setSignedContract] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  const runAction = async (action) => {
    try {
      setIsBusy(true);
      setError('');
      return await action();
    } catch (actionError) {
      setError(actionError.message);
      return null;
    } finally {
      setIsBusy(false);
    }
  };

  const request = (payload) => runAction(async () => {
    const result = await requestContractOffer(simulationId, payload);
    setNegotiation(result);
    onChanged?.();
    return result;
  });

  const counter = (payload) => runAction(async () => {
    const result = await counterContractOffer(simulationId, negotiation.id, payload);
    setNegotiation(result);
    onChanged?.();
    return result;
  });

  // target (vojska/grupa) je potreban samo za proaktivnu ponudu kompanije koja jos nema cilj.
  const sign = (variant, target = null) => runAction(async () => {
    const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion, ...(target ?? {}) });
    setSignedContract(contract);
    setNegotiation((previous) => (previous ? { ...previous, status: 'signed', contractId: contract.id } : previous));
    onChanged?.(contract);
    return contract;
  });

  const cancel = () => runAction(async () => {
    const result = await cancelContractNegotiation(simulationId, negotiation.id);
    setNegotiation(result);
    onChanged?.();
    return result;
  });

  const open = (existing) => {
    setNegotiation(existing);
    setSignedContract(null);
    setError('');
  };

  const reset = () => open(null);

  return { negotiation, signedContract, isBusy, error, request, counter, sign, cancel, open, reset };
}

export default useContractNegotiation;
