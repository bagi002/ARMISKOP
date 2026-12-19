import { nextSortState } from './uiKit.js';

function matchesDirectoryQuery(query, ...names) {
  const needle = query.trim().toLocaleLowerCase('sr');
  return !needle || names.some((name) => String(name ?? '').toLocaleLowerCase('sr').includes(needle));
}

function readDirectoryOrder(params, columns, fallback = null) {
  const [key, direction] = (params.get('order') ?? '').split(':');
  return (direction === 'asc' || direction === 'desc') && columns.some((column) => column.key === key && column.sortable)
    ? { key, direction }
    : fallback;
}

function updateDirectoryOrder(params, current, key) {
  const order = nextSortState(current, key);
  const next = new URLSearchParams(params);
  next.set('order', `${order.key}:${order.direction}`);
  return next;
}

export { matchesDirectoryQuery, readDirectoryOrder, updateDirectoryOrder };
