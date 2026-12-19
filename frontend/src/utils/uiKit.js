// Logika baznih UI komponenti dizajn sistema igre (REQ-SW-571, REQ-SW-952): tabela, tabovi, polje forme, stanje prikaza, obavjestenja.
const TONES = Object.freeze(['neutral', 'gold', 'green', 'red', 'blue', 'ai']);
const BUTTON_VARIANTS = Object.freeze(['primary', 'secondary', 'ghost', 'danger']);
const MAX_TOASTS = 4;

function resolveTone(tone) {
  return TONES.includes(tone) ? tone : 'neutral';
}

function resolveButtonVariant(variant) {
  return BUTTON_VARIANTS.includes(variant) ? variant : 'secondary';
}

function joinClasses(...parts) {
  return parts.filter(Boolean).join(' ') || undefined;
}

// Zajednicka klasa zaglavlja i celije kolone: `numeric` je desno poravnat broj koji se ne prelama.
function columnClassName(column) {
  return joinClasses((column.numeric || column.align === 'right') && 'align-right', column.numeric && 'is-number', column.className);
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

// Stanje prikaza: podaci koji su vec stigli ostaju vidljivi i dok se osvjezavaju i kad osvjezavanje ne uspije.
function resolveViewState({ isLoading, error, hasData, isEmpty }) {
  if (!hasData && error) return 'error';
  if (!hasData && isLoading) return 'loading';
  return isEmpty ? 'empty' : 'ready';
}

function fieldIds(id) {
  return { helpId: `${id}-help`, errorId: `${id}-error` };
}

// Atributi kontrole u polju forme; vraca samo ono sto polje zna, pa svojstva kontrole ostaju.
function fieldControlProps({ id, help, error, required, describedBy }) {
  const { helpId, errorId } = fieldIds(id);
  const described = joinClasses(describedBy, help && helpId, error && errorId);
  return {
    id,
    ...(described ? { 'aria-describedby': described } : {}),
    ...(error ? { 'aria-invalid': true } : {}),
    ...(required ? { required: true } : {})
  };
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
  columnClassName,
  fieldControlProps,
  fieldIds,
  gameTabIds,
  joinClasses,
  moveTabIndex,
  nextSortState,
  removeToast,
  resolveButtonVariant,
  resolveTone,
  resolveViewState,
  sortRows
};
