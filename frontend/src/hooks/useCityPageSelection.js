import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { gameTabIds } from '../utils/uiKit';

const CITY_TABS = ['overview', 'factories', 'universities', 'infrastructure'];
const NEW_ITEM = 'new';
const LATEST_ITEM = 'latest';

// Kartica i izabrana fabrika/univerzitet stranice grada cuvaju se u URL-u (?tab=&factory=&university=).
function useCityPageSelection(groupId) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = CITY_TABS.includes(requestedTab) ? requestedTab : 'overview';
  const overviewTarget = useRef(null);

  useEffect(() => {
    if (tab !== overviewTarget.current) return;
    overviewTarget.current = null;
    document.getElementById(gameTabIds(groupId, tab).panelId)?.focus();
  }, [groupId, tab]);

  const update = useCallback((changes) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '' || (key === 'tab' && value === 'overview')) next.delete(key);
      else next.set(key, String(value));
    });
    return next;
  }, { replace: true }), [setSearchParams]);

  return {
    tab,
    factoryId: searchParams.get('factory') ?? '',
    universityId: searchParams.get('university') ?? '',
    selectTab: (key) => update({ tab: key }),
    openOverviewTab: (key, factoryId) => {
      overviewTarget.current = key;
      update(factoryId == null ? { tab: key } : { tab: key, factory: factoryId });
    },
    selectFactory: (id) => update({ tab: 'factories', factory: id }),
    selectUniversity: (id) => update({ tab: 'universities', university: id })
  };
}

// Izabrani objekat iz liste: trazeni id, "new" za formu gradnje, "latest" za poslednji izgradjen,
// inace prvi u listi (ili gradnja ako je lista prazna).
function resolveSelection(items, requestedId) {
  if (requestedId === NEW_ITEM || items.length === 0) return { isNew: true, item: null };
  if (requestedId === LATEST_ITEM) return { isNew: false, item: items.reduce((latest, item) => (item.id > latest.id ? item : latest)) };
  const item = items.find((candidate) => String(candidate.id) === requestedId) ?? items[0];
  return { isNew: false, item };
}

export { LATEST_ITEM, NEW_ITEM, resolveSelection, useCityPageSelection };
