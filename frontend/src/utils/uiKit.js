// Logika baznih UI komponenti dizajn sistema igre (REQ-SW-571): sortiranje tabele, tabovi, obavjestenja.
const TONES = Object.freeze(['neutral', 'gold', 'green', 'red', 'blue', 'ai']);
const BUTTON_VARIANTS = Object.freeze(['primary', 'secondary', 'ghost', 'danger']);
const MAX_TOASTS = 4;

function resolveTone(tone) {
  return TONES.includes(tone) ? tone : 'neutral';
}

function resolveButtonVariant(variant) {
  return BUTTON_VARIANTS.includes(variant) ? variant : 'secondary';
}

// Klik na zaglavlje: nova kolona -> rastuce, ista kolona -> obrnuto.
function nextSortState(current, key) {
  if (!current || current.key !== key) return { key, direction: 'asc' };
  return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
}

function compareValues(left, right) {
  const leftEmpty = left === null || left === undefined || left === '';
  const rightEmpty = right === null || right === undefined || right === '';
  if (leftEmpty || rightEmpty) return leftEmpty === rightEmpty ? 0 : leftEmpty ? 1 : -1;
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), 'sr', { numeric: true, sensitivity: 'base' });
}

// Stabilno sortiranje; prazne vrijednosti uvijek idu na kraj, bez obzira na smjer.
function sortRows(rows, columns, sort) {
  const list = Array.isArray(rows) ? [...rows] : [];
  const column = sort ? columns.find((entry) => entry.key === sort.key) : null;
  if (!column) return list;
  const valueOf = column.sortValue ?? ((row) => row[column.key]);
  const factor = sort.direction === 'desc' ? -1 : 1;
  return list
    .map((row, index) => ({ row, index, value: valueOf(row) }))
    .sort((a, b) => {
      const aEmpty = a.value === null || a.value === undefined || a.value === '';
      const bEmpty = b.value === null || b.value === undefined || b.value === '';
      if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
      return compareValues(a.value, b.value) * factor || a.index - b.index;
    })
    .map((entry) => entry.row);
}

function gameTabIds(groupId, key) {
  const suffix = encodeURIComponent(key);
  return { tabId: `${groupId}-tab-${suffix}`, panelId: `${groupId}-panel-${suffix}` };
}

// Tastatura u tabovima (WAI-ARIA): lijevo/desno kruze, Home/End idu na krajeve; ostali tasteri ne mijenjaju izbor.
function moveTabIndex(count, index, key) {
  if (count <= 0) return 0;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return index;
}

// Red obavjestenja: najnovije na kraju, najvise MAX_TOASTS istovremeno (najstarije ispada).
function addToast(list, toast) {
  const next = [...list, { ...toast, tone: resolveTone(toast.tone) }];
  return next.slice(-MAX_TOASTS);
}

function removeToast(list, id) {
  return list.filter((toast) => toast.id !== id);
}

export {
  BUTTON_VARIANTS,
  MAX_TOASTS,
  TONES,
  addToast,
  gameTabIds,
  moveTabIndex,
  nextSortState,
  removeToast,
  resolveButtonVariant,
  resolveTone,
  sortRows
};
