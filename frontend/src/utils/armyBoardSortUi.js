// Poredak spiska (REQ-SW-1418): dok je kolona izabrana, spisak pokazuje samo jedinice, a treći klik vraća formacije.
const READERS = Object.freeze({
  name: (row) => row.name,
  city: (row) => row.city,
  personnel: (row) => row.personnel,
  fill: (row) => row.fill,
  missing: (row) => row.missing,
  distance: (row) => row.distance,
  weapons: (row) => row.weapons,
  points: (row) => row.points
});
const ASCENDING_FIRST = new Set(['name', 'city', 'fill']);

const firstDirection = (key) => (ASCENDING_FIRST.has(key) ? 'asc' : 'desc');
const createSort = (key) => (READERS[key] ? { key, direction: firstDirection(key) } : null);

function nextSort(current, key) {
  if (current?.key !== key) return { key, direction: firstDirection(key) };
  return current.direction === firstDirection(key) ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' } : null;
}

// Kolona kategorije se reda po manjku te kategorije; jedinice bez podatka su uvijek na kraju.
function sortBoardUnits(rows, sort) {
  if (!sort) return rows;
  const names = new Map(rows.map((row) => [row.id, row.name]));
  const read = READERS[sort.key] ?? ((row) => row.supply.get(sort.key)?.missing ?? null);
  const turn = sort.direction === 'asc' ? 1 : -1;
  const isEmpty = (value) => value === null || value === undefined || value === '';
  return rows.filter(({ kind }) => kind === 'unit').map((row) => ({ ...row, depth: 0, parentName: names.get(row.parentId) ?? '' })).sort((left, right) => {
    const [a, b] = [read(left), read(right)];
    if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
    return (typeof a === 'string' ? a.localeCompare(b, 'sr', { numeric: true }) : a - b) * turn || left.name.localeCompare(right.name, 'sr', { numeric: true });
  });
}

export { createSort, nextSort, sortBoardUnits };
