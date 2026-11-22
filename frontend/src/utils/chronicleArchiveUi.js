// Arhiva hronike u ljusci igre (REQ-SW-591, UI-10): strelice gore/dolje, Home i End biraju izdanje.
const ARCHIVE_KEYS = Object.freeze(['ArrowUp', 'ArrowDown', 'Home', 'End']);

function moveEditionSelection(editions, selectedTurn, key) {
  const list = editions ?? [];
  if (list.length === 0 || !ARCHIVE_KEYS.includes(key)) return selectedTurn;
  const index = list.findIndex((entry) => entry.turnNumber === selectedTurn);
  if (key === 'Home') return list[0].turnNumber;
  if (key === 'End') return list.at(-1).turnNumber;
  if (index < 0) return list[0].turnNumber;
  const next = key === 'ArrowDown' ? Math.min(list.length - 1, index + 1) : Math.max(0, index - 1);
  return list[next].turnNumber;
}

function describeArchiveCount(editions) {
  if (editions === null) return 'ucitavanje';
  const count = editions.length;
  return count === 1 ? '1 izdanje' : `${count} izdanja`;
}

export { ARCHIVE_KEYS, describeArchiveCount, moveEditionSelection };
