// Datum postavljanja na market i povlacenja proizvoda kompanije (REQ-SW-222); jedan potez traje tri meseca.
const MONTHS_PER_TURN = 3;
const WITHDRAWN_SALES_STATUSES = new Set(['withdrawn', 'unavailable']);
const LEGACY_WITHDRAWN_TURN = -9999;

function isProductWithdrawn(product) {
  return product.phase === 'archived' || WITHDRAWN_SALES_STATUSES.has(product.salesStatus);
}

function resolveProductTurnDate(turn, timeline) {
  if (turn === null || turn === undefined || !timeline) return null;
  const monthIndex = Number(timeline.year) * 12 + (Number(timeline.month) - 1) + (Number(turn) - Number(timeline.turn)) * MONTHS_PER_TURN;
  if (!Number.isFinite(monthIndex)) return null;
  return { year: Math.floor(monthIndex / 12), month: (monthIndex % 12) + 1 };
}

function formatDate(date) {
  return date ? `${String(date.month).padStart(2, '0')}/${date.year}` : null;
}

function resolveListedTurn(product) {
  return product.listedTurn ?? product.launchedTurn;
}

function resolveKnownWithdrawnTurn(product) {
  const turn = product.withdrawnTurn;
  return turn === null || turn === undefined || Number(turn) <= LEGACY_WITHDRAWN_TURN ? null : Number(turn);
}

function resolveListedDate(product, timeline) {
  return resolveProductTurnDate(resolveListedTurn(product), timeline);
}

function formatListedDate(product, timeline) {
  return formatDate(resolveListedDate(product, timeline)) ?? '-';
}

function describeListing(product) {
  return product.listedBeforeStart ? 'od početka' : 'novi proizvod';
}

function formatWithdrawnDate(product, timeline) {
  return formatDate(resolveProductTurnDate(resolveKnownWithdrawnTurn(product), timeline)) ?? 'prije evidencije';
}

function formatMarketDuration(product, timeline) {
  const end = isProductWithdrawn(product) ? resolveKnownWithdrawnTurn(product) : timeline?.turn;
  const start = resolveListedTurn(product);
  if (end === null || end === undefined || start === null || start === undefined) return '-';
  const months = Math.max(0, Number(end) - Number(start)) * MONTHS_PER_TURN;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} mes.`;
  return rest === 0 ? `${years} god.` : `${years} god. ${rest} mes.`;
}

function splitProductsByAvailability(products) {
  const active = [];
  const withdrawn = [];
  for (const product of products ?? []) (isProductWithdrawn(product) ? withdrawn : active).push(product);
  withdrawn.sort((left, right) => (resolveKnownWithdrawnTurn(right) ?? -Infinity) - (resolveKnownWithdrawnTurn(left) ?? -Infinity) || right.id - left.id);
  return { active, withdrawn };
}

export {
  describeListing,
  formatListedDate,
  formatMarketDuration,
  formatWithdrawnDate,
  isProductWithdrawn,
  resolveKnownWithdrawnTurn,
  resolveListedDate,
  resolveListedTurn,
  splitProductsByAvailability
};
