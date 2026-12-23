import { useEffect, useState } from 'react';
import { currentCounterValue } from '../utils/negotiationChangeUi';

// Nacrt kontraponude dijele forma i prikaz razlike (REQ-SW-1386). Nova verzija ponude vraća polje na njenu vrijednost.
function useCounterDraft(negotiation) {
  const [parameter, setParameter] = useState('quantity');
  const [value, setValue] = useState(() => currentCounterValue(negotiation, 'quantity'));
  useEffect(() => { setValue(currentCounterValue(negotiation, parameter)); }, [negotiation.id, negotiation.offerVersion]);
  const selectParameter = (next) => {
    setParameter(next);
    setValue(currentCounterValue(negotiation, next));
  };
  return { parameter, value, selectParameter, setValue };
}

export default useCounterDraft;
