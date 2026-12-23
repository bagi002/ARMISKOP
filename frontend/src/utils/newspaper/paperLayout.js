// Mjere novinskog lista (REQ-SW-1379): koliko je velika strana, staju li dvije jedna do druge i koliko kolona nosi.
const DEFAULT_STAGE = { width: 1780, height: 1000 };
// Slobodan rub stola oko papira.
const STAGE_INSET = { x: 44, y: 16 };
const MAX_RATIO = 0.86;
const MIN_SPREAD_PAGE = 540;
const MIN_PAGE_HEIGHT = 420;
const COLUMN_GAP = 24;
// Zaglavlje strane (rubrika, naziv lista, broj strane) i donja margina.
const FOLIO_HEIGHT = 34;

function resolveColumns(contentWidth) {
  if (contentWidth >= 1080) return 4;
  if (contentWidth >= 690) return 3;
  return contentWidth >= 420 ? 2 : 1;
}

function resolvePaperLayout({ width, height } = {}) {
  const stageWidth = (width > 0 ? width : DEFAULT_STAGE.width) - STAGE_INSET.x;
  const stageHeight = (height > 0 ? height : DEFAULT_STAGE.height) - STAGE_INSET.y;
  const pageHeight = Math.max(MIN_PAGE_HEIGHT, Math.floor(stageHeight));
  const spreadPage = Math.floor(Math.min(pageHeight * MAX_RATIO, stageWidth / 2));
  const isSpread = spreadPage >= MIN_SPREAD_PAGE;
  const pageWidth = isSpread ? spreadPage : Math.floor(Math.min(pageHeight * MAX_RATIO, stageWidth));
  const margin = pageWidth >= 700 ? 34 : 22;
  const contentWidth = pageWidth - margin * 2;
  const columns = resolveColumns(contentWidth);
  return {
    key: `${pageWidth}x${pageHeight}:${isSpread ? 2 : 1}`,
    isSpread, pageWidth, pageHeight, margin, columns,
    columnGap: COLUMN_GAP,
    columnWidth: Math.floor((contentWidth - COLUMN_GAP * (columns - 1)) / columns),
    contentWidth,
    folioHeight: FOLIO_HEIGHT,
    contentHeight: pageHeight - Math.round(margin * 0.7) - FOLIO_HEIGHT - Math.round(margin * 0.8)
  };
}

function spanWidth(layout, span) {
  const count = Math.min(span, layout.columns);
  return layout.columnWidth * count + layout.columnGap * (count - 1);
}

// Prizori listanja: naslovna je sama desno, zatim lijeva i desna strana, a parna posljednja ostaje sama lijevo.
function buildPaperViews(pageCount, isSpread) {
  if (!isSpread) return Array.from({ length: pageCount }, (_, index) => [null, index + 1]);
  const views = pageCount > 0 ? [[null, 1]] : [];
  for (let page = 2; page <= pageCount; page += 2) views.push([page, page + 1 <= pageCount ? page + 1 : null]);
  return views;
}

function viewOfPage(views, pageNumber) {
  const index = views.findIndex((view) => view.includes(pageNumber));
  return index === -1 ? 0 : index;
}

function describeView(view, pageCount) {
  const pages = (view ?? []).filter(Boolean);
  if (!pages.length) return '';
  return pages.length === 2 ? `Strane ${pages[0]}–${pages[1]} od ${pageCount}` : `Strana ${pages[0]} od ${pageCount}`;
}

// Tastatura lista strane; kombinacije sa Ctrl, Alt i Meta ostaju pregledaču.
function resolvePaperKey({ key, ctrlKey, altKey, metaKey }) {
  if (ctrlKey || altKey || metaKey) return null;
  if (key === 'ArrowRight' || key === 'PageDown') return 'next';
  if (key === 'ArrowLeft' || key === 'PageUp') return 'previous';
  if (key === 'Home') return 'first';
  return key === 'End' ? 'last' : null;
}

export { buildPaperViews, describeView, resolvePaperKey, resolvePaperLayout, spanWidth, viewOfPage };
