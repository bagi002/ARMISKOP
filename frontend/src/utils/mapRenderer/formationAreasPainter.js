import { buildAreaOutline } from '../armyLayoutUi.js';
import { worldToScreen } from './mapCamera.js';
import { MAP_FONT_FAMILY } from './mapFonts.js';
import { listUnitPlates } from './mapUnitPainter.js';

// Područja formacija na karti vojske (REQ-SW-1375). areas: [{ id, name, color, points: [[x, y]], center: [x, y], isSelected }]
// u koordinatama mape; path2d (REQ-SW-1377) je tačan dio prostora umjesto obuhvata jedinica. Površine idu ispod oznaka jedinica, a boje oznaka i nazivi iznad njih.
const AREA_RADIUS_PX = 27;
const DARK = 'rgba(10, 12, 9, 0.85)';
const LABEL_FONT = `700 14px ${MAP_FONT_FAMILY}`;
const LABEL_HEIGHT = 22;

const toScreen = (view, [x, y]) => {
  const point = worldToScreen(view.camera, view.viewport, x, y);
  return [point.x, point.y];
};

function tracePath(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

const byImportance = (areas) => [...areas].sort((left, right) => Number(left.isSelected) - Number(right.isSelected));

// Dio prostora koji brigada dobija, u koordinatama mape.
function paintZone(ctx, { camera, viewport }, { color, path2d }) {
  ctx.save();
  ctx.translate(viewport.width / 2 - camera.cx * camera.scale, viewport.height / 2 - camera.cy * camera.scale);
  ctx.scale(camera.scale, camera.scale);
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = color;
  ctx.fill(path2d, 'evenodd');
  ctx.globalAlpha = 1;
  for (const [strokeStyle, width] of [[DARK, 6], [color, 2.5]]) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = width / camera.scale;
    ctx.stroke(path2d);
  }
  ctx.restore();
}

// Nacrtani ili upisani prostor formacije: isprekidana linija; dok se crta, linija je otvorena.
function createAreaOutlineOverlay(outline, next = null) {
  if (!outline) return next;
  return (ctx, view) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    outline.points.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](...toScreen(view, point)));
    if (!outline.isOpen) ctx.closePath();
    for (const [color, width, dash] of [[DARK, 6, []], [outline.color, 3, [10, 7]]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.stroke();
    }
    ctx.restore();
    next?.(ctx, view);
  };
}

function createFormationAreasUnderlay(areas, hasSelection) {
  return (ctx, view) => {
    ctx.save();
    ctx.lineJoin = 'round';
    byImportance(areas).forEach((area) => {
      const isQuiet = hasSelection && !area.isSelected;
      if (area.path2d) return paintZone(ctx, view, area);
      tracePath(ctx, buildAreaOutline(area.points.map((point) => toScreen(view, point)), AREA_RADIUS_PX));
      ctx.globalAlpha = isQuiet ? 0.1 : area.isSelected ? 0.34 : 0.22;
      ctx.fillStyle = area.color;
      ctx.fill();
      ctx.globalAlpha = isQuiet ? 0.45 : 1;
      for (const [color, width] of [[DARK, area.isSelected ? 7 : 5], [area.color, area.isSelected ? 3.5 : 2]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      return undefined;
    });
    ctx.restore();
  };
}

const overlaps = (left, right) => left.x < right.x + right.w && right.x < left.x + left.w && left.y < right.y + right.h && right.y < left.y + left.h;

// Naziv stoji uz područje, na prvom mjestu gdje ne zaklanja drugi naziv ni oznake jedinica.
function placeLabel({ width, viewport, outline, center, taken }) {
  const ys = outline.map(([, y]) => y);
  const xs = outline.map(([x]) => x);
  const options = [
    [center[0] - width / 2, Math.min(...ys) - LABEL_HEIGHT / 2], [center[0] - width / 2, Math.max(...ys) - LABEL_HEIGHT / 2],
    [center[0] - width / 2, center[1] - LABEL_HEIGHT / 2], [Math.min(...xs) - width / 2, center[1]], [Math.max(...xs) - width / 2, center[1]]
  ].map(([x, y]) => ({
    x: Math.min(viewport.width - width - 6, Math.max(6, x)), y: Math.min(viewport.height - LABEL_HEIGHT - 6, Math.max(6, y)), w: width, h: LABEL_HEIGHT
  }));
  const score = (rect) => taken.reduce((sum, entry) => sum + (overlaps(rect, entry) ? entry.weight : 0), 0);
  return options.map((rect) => ({ rect, score: score(rect) })).sort((left, right) => left.score - right.score)[0].rect;
}

function paintLabels(ctx, view, areas, plates, hasSelection) {
  const taken = plates.map(({ rect }) => ({ ...rect, weight: 1 }));
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  [...byImportance(areas)].reverse().forEach((area) => {
    const outline = buildAreaOutline(area.points.map((point) => toScreen(view, point)), AREA_RADIUS_PX);
    const center = toScreen(view, area.center);
    if (center[0] < 0 || center[1] < 0 || center[0] > view.viewport.width || center[1] > view.viewport.height) return;
    const rect = placeLabel({ width: Math.ceil(ctx.measureText(area.name).width) + 18, viewport: view.viewport, outline, center, taken });
    taken.push({ ...rect, weight: 4 });
    ctx.globalAlpha = hasSelection && !area.isSelected ? 0.6 : 1;
    ctx.fillStyle = DARK;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.fillStyle = area.color;
    ctx.fillRect(rect.x, rect.y, 4, rect.h);
    ctx.fillText(area.name, rect.x + 11, rect.y + rect.h / 2 + 1);
  });
  ctx.globalAlpha = 1;
}

// colorByUnit: jedinica -> boja formacije; matchedIds: pogoci filtera i pretrage dobijaju žuti okvir.
function createFormationMarksOverlay({ areas, colorByUnit, matchedIds = null, hasSelection = false }, next = null) {
  return (ctx, view) => {
    const plates = listUnitPlates(view).map(({ entry, rect }) => ({ entry, rect, ids: [entry.nodeId, ...entry.memberIds].map(Number) }));
    ctx.save();
    plates.forEach(({ rect, ids }) => {
      const color = colorByUnit.get(ids.find((id) => colorByUnit.has(id)));
      if (!color) return;
      ctx.fillStyle = DARK;
      ctx.fillRect(rect.x - 1, rect.y + rect.h, rect.w + 2, 7);
      ctx.fillStyle = color;
      ctx.fillRect(rect.x, rect.y + rect.h + 1, rect.w, 5);
      if (matchedIds && ids.some((id) => matchedIds.has(id))) {
        ctx.strokeStyle = '#ffcb5c';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 15);
      }
    });
    paintLabels(ctx, view, areas, plates, hasSelection);
    ctx.restore();
    next?.(ctx, view);
  };
}

export { createAreaOutlineOverlay, createFormationAreasUnderlay, createFormationMarksOverlay };
