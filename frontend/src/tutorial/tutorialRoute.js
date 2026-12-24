import { resolveNavHref } from '../utils/simulationNavigation.js';

// Putanja koraka obilaska i provjera da li je ekran već otvoren (REQ-SW-683).
function resolveStepPath(simulationId, step, ownedStates) {
  if (!step) return null;
  if (step.routeKind === 'ownedState') {
    const path = resolveNavHref(simulationId, { routeKind: 'ownedState' }, { ownedStates });
    return step.stateTab ? `${path}?tab=${step.stateTab}` : path;
  }
  if (!('routeSuffix' in step)) return null;
  return resolveNavHref(simulationId, { routeSuffix: step.routeSuffix ?? '' }, { ownedStates });
}

function pathMatches(pathname, search, targetPath) {
  if (!targetPath) return true;
  try {
    const url = new URL(targetPath, globalThis.location?.origin ?? 'http://local');
    if (url.pathname !== pathname) return false;
    if (!url.search) return true;
    const wanted = new URLSearchParams(url.search);
    const current = new URLSearchParams(search);
    for (const [key, value] of wanted.entries()) {
      if (current.get(key) !== value) return false;
    }
    return true;
  } catch {
    return pathname === targetPath;
  }
}

export { pathMatches, resolveStepPath };
