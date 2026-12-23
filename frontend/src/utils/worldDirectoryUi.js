import { resolveDirectoryBackLink } from './cityReturnPath.js';

function worldDirectoryReturn(pathname, searchParams, id, key = 'entry') {
  const next = new URLSearchParams(searchParams);
  next.set(key, id);
  return `${pathname}?${next}`;
}

function selectedDirectoryEntry(items, id) {
  return items.find((entry) => String(entry.id) === id) ?? items[0] ?? null;
}

function resolveWorldDirectoryReturn(params, simulationId) {
  return resolveDirectoryBackLink(params, simulationId);
}

export { resolveWorldDirectoryReturn, selectedDirectoryEntry, worldDirectoryReturn };
