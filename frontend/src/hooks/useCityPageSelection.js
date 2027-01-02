import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { resolveCityTab } from '../utils/cityTabsUi';
import { gameTabIds } from '../utils/uiKit';

const NEW_ITEM = 'new';
const LATEST_ITEM = 'latest';
// Razvojne kompanije dijele spisak Privrede sa fabrikama, pa njihov ID nosi prefiks.
const DEVELOPMENT_PREFIX = 'dev-';
const NEW_DEVELOPMENT_ITEM = 'new-dev';
const LATEST_DEVELOPMENT_ITEM = 'latest-dev';

// Kartica i izabrana fabrika/univerzitet stranice grada cuvaju se u URL-u (?tab=&factory=&university=, REQ-SW-1580).
function useCityPageSelection(groupId) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = resolveCityTab(searchParams.get('tab'));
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
    openOverviewTab: (key, params = {}) => {
      overviewTarget.current = key;
      update({ tab: key, ...params });
    },
    selectFactory: (id) => update({ tab: 'economy', factory: id }),
    selectUniversity: (id) => update({ tab: 'science', university: id })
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

export { DEVELOPMENT_PREFIX, LATEST_DEVELOPMENT_ITEM, LATEST_ITEM, NEW_DEVELOPMENT_ITEM, NEW_ITEM, resolveSelection, useCityPageSelection };
