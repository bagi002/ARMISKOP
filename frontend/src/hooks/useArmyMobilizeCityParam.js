import { useEffect, useRef } from 'react';

// Sa mape: ?cityId= otvara formu nove jedinice sa tim gradom mobilizacije (Issue #659, REQ-SW-1281).
function useArmyMobilizeCityParam({ army, searchParams, setSearchParams, onOpenCreateGroup }) {
  const openedFor = useRef(null);
  useEffect(() => {
    const cityId = Number(searchParams.get('cityId'));
    if (!army || !Number.isInteger(cityId) || cityId <= 0) return;
    if (openedFor.current === cityId) return;
    openedFor.current = cityId;
    onOpenCreateGroup(null, cityId);
    const next = new URLSearchParams(searchParams);
    next.delete('cityId');
    setSearchParams(next, { replace: true });
  }, [army, onOpenCreateGroup, searchParams, setSearchParams]);
}

export default useArmyMobilizeCityParam;
