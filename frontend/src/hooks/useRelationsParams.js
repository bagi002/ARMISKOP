import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

// Izbor je u adresi: prezivljava ponovno montiranje sadrzaja posle poteza (REQ-SW-680, REQ-SW-577).
function useRelationsParams() {
  const [params, setParams] = useSearchParams();

  const update = useCallback((changes) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, String(value));
      });
      return next;
    }, { replace: true });
  }, [setParams]);

  return {
    // Link "Ambasada" druge drzave nosi ?from= i mora otvoriti bas ambasade.
    panel: params.get('panel') ?? (/^\d+$/.test(params.get('from') ?? '') ? 'embassies' : 'states'),
    query: params.get('q') ?? '',
    filter: params.get('filter') ?? 'all',
    sort: params.get('sort') ?? 'priority',
    selectedId: params.get('with'),
    update
  };
}

export default useRelationsParams;
