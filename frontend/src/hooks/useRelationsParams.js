import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { resolveDeskAddress } from '../utils/relationsSectionsUi';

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

  const from = /^\d+$/.test(params.get('from') ?? '') ? params.get('from') : null;
  return {
    // Link "Ambasada" druge drzave nosi ?from= i mora otvoriti bas ambasade.
    panel: params.get('panel') ?? (from ? 'embassies' : 'states'),
    query: params.get('q') ?? '',
    filter: params.get('filter') ?? 'all',
    sort: params.get('sort') ?? 'priority',
    selectedId: params.get('with'),
    section: params.get('section'),
    rawPanel: params.get('panel'),
    rawFilter: params.get('filter'),
    areRepublicsOpen: params.get('republics') === 'open',
    from,
    update
  };
}

// Isti parametri za Komandni sto (REQ-SW-1364): stare adrese kartica daju filter i odjeljak dosijea, a prva izmjena ih zamjenjuje.
function useRelationsDeskParams(canAct) {
  const params = useRelationsParams();
  const { canonical, ...address } = resolveDeskAddress(params, canAct);
  return { ...params, ...address, update: (changes) => params.update({ ...canonical, ...changes }) };
}

export { useRelationsDeskParams };

export default useRelationsParams;
