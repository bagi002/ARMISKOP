import { useEffect, useState } from 'react';
import { requestWarApi } from '../api/simulationWarsApiClient';

function useLanJoinHosts(enabled) {
  const [state, setState] = useState({ hosts: [], loading: enabled });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    requestWarApi('/lan-join', { signal: controller.signal, fallbackMessage: 'Mrežna adresa nije dostupna.' })
      .then((data) => {
        if (!controller.signal.aborted) setState({ hosts: data?.hosts ?? [], loading: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ hosts: [], loading: false });
      });
    return () => controller.abort();
  }, [enabled, attempt]);

  return {
    ...state,
    retry: () => {
      setState({ hosts: [], loading: true });
      setAttempt((current) => current + 1);
    }
  };
}

export default useLanJoinHosts;
