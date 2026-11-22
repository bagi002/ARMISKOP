import { useCallback, useEffect, useState } from 'react';
import { answerPeaceNegotiation, fetchPeaceNegotiations } from '../api/simulationPeaceNegotiationApi';
import { useToast } from '../components/ui';

const ACTION_NOTICES = Object.freeze({
  accept: 'Ponuda je prihvacena.', reject: 'Ponuda je odbijena; pregovor je zatvoren.', withdraw: 'Ponuda je povucena.'
});

// Pregovori o miru jednog rata (REQ-SW-609). version se povecava kada se otvori nov pregovor ili posalje kontra-ponuda;
// onSigned ponovo ucitava rat kada je mir potpisan.
function useWarNegotiations(simulationId, warId, { version = 0, onSigned } = {}) {
  const { notify } = useToast();
  const [negotiations, setNegotiations] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const reload = useCallback(async () => {
    try {
      setNegotiations(await fetchPeaceNegotiations(simulationId, warId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, warId]);

  useEffect(() => {
    reload();
  }, [reload, version]);

  const act = useCallback(async (negotiationId, action) => {
    setBusyId(negotiationId);
    try {
      const next = await answerPeaceNegotiation(simulationId, warId, negotiationId, action);
      setNegotiations(next);
      const changed = next.find((entry) => entry.id === negotiationId);
      if (changed?.status === 'accepted') {
        notify({ tone: 'green', title: 'Mir potpisan', message: changed.resultMessage ?? '' });
        onSigned?.();
      } else if (changed?.status === 'failed') {
        notify({ tone: 'red', title: 'Mir nije potpisan', message: changed.resultMessage ?? '' });
      } else {
        notify({ tone: 'gold', title: 'Pregovor', message: ACTION_NOTICES[action] ?? 'Sacuvano.' });
      }
    } catch (actionError) {
      notify({ tone: 'red', title: 'Pregovor', message: actionError.message });
      reload();
    } finally {
      setBusyId(null);
    }
  }, [notify, onSigned, reload, simulationId, warId]);

  const openCount = negotiations.filter((entry) => entry.status === 'open').length;
  return { negotiations, error, busyId, openCount, reload, act };
}

export default useWarNegotiations;
