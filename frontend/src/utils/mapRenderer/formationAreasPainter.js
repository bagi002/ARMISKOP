import { worldToScreen } from './mapCamera.js';
import { MAP_FONT_FAMILY } from './mapFonts.js';
import { listUnitPlates } from './mapUnitPainter.js';

// Prostori formacija na karti vojske (REQ-SW-1375, REQ-SW-1432). areas: [{ id, name, color, path2d, label: { x, y }, isSelected }]
// u koordinatama mape. Površine idu ispod simbola jedinica, a nazivi iznad njih.
const DARK = 'rgba(10, 12, 9, 0.85)';
const LIGHT = '#f4ecd2';
const LABEL_FONT = `700 14px ${MAP_FONT_FAMILY}`;
const LABEL_HEIGHT = 22;
const BAR_HEIGHT = 5;
// Boja države ispod prostora se prigušuje, da boja formacije na mapi bude ista kao u spisku.
const GROUND = 'rgba(38, 42, 35, 0.62)';
const FILL = Object.freeze({ quiet: 0.14, base: 0.4, selected: 0.62 });

const toScreen = (view, [x, y]) => {
  const point = worldToScreen(view.camera, view.viewport, x, y);
  return [point.x, point.y];
};

const byImportance = (areas) => [...areas].sort((left, right) => Number(left.isSelected) - Number(right.isSelected));

// Rub u boji formacije ide samo sa njene strane granice, pa se na zajedničkoj granici vide obje boje.
function paintArea(ctx, { path2d, color, isSelected }, { scale, isQuiet }) {
  ctx.save();
  ctx.fillStyle = GROUND;
  ctx.fill(path2d, 'evenodd');
  ctx.globalAlpha = isQuiet ? FILL.quiet : isSelected ? FILL.selected : FILL.base;
  ctx.fillStyle = color;
  ctx.fill(path2d, 'evenodd');
  ctx.clip(path2d, 'evenodd');
  ctx.globalAlpha = isQuiet ? 0.5 : 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = (isSelected ? 10 : 5) / scale;
  ctx.stroke(path2d);
  ctx.restore();
}

function strokePath(ctx, path2d, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path2d);
}

function paintAreas(ctx, { areas, hasSelection, focus, scale }) {
  const drawn = byImportance(areas).filter((area) => area.path2d);
  ctx.lineJoin = 'round';
  drawn.forEach((area) => paintArea(ctx, area, { scale, isQuiet: hasSelection && !area.isSelected }));
  drawn.forEach((area) => strokePath(ctx, area.path2d, DARK, 1.6 / scale));
  if (focus?.path2d) [[DARK, 7], [LIGHT, 3.5]].forEach(([color, width]) => strokePath(ctx, focus.path2d, color, width / scale));
}

const PAN_MARGIN = 0.2;

// Prostori se crtaju u bitmapu nešto veću od platna, pa pomjeranje karte samo pomjera sliku. Dok se zum mijenja crtaju se
// direktno, a nova bitmapa nastaje tek kada zum miruje. focus: izabrana viša formacija čiji su podređeni nacrtani unutra; njen obris je najjača linija.
function createFormationAreasUnderlay(areas, hasSelection, focus = null) {
  let cache = null;
  let lastScale = null;
  const isUsable = ({ camera, viewport }, dpr) => cache && cache.scale === camera.scale && cache.dpr === dpr
    && cache.width === viewport.width && cache.height === viewport.height
    && Math.abs(camera.cx - cache.cx) * camera.scale <= viewport.width * PAN_MARGIN && Math.abs(camera.cy - cache.cy) * camera.scale <= viewport.height * PAN_MARGIN;
  const paintDirect = (ctx, { camera, viewport }) => {
    ctx.save();
    ctx.translate(viewport.width / 2 - camera.cx * camera.scale, viewport.height / 2 - camera.cy * camera.scale);
    ctx.scale(camera.scale, camera.scale);
    paintAreas(ctx, { areas, hasSelection, focus, scale: camera.scale });
    ctx.restore();
  };
  const draw = ({ camera, viewport }, dpr) => {
    const canvas = document.createElement('canvas');
    const [width, height] = [viewport.width * (1 + 2 * PAN_MARGIN), viewport.height * (1 + 2 * PAN_MARGIN)];
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    const ctx = canvas.getContext('2d');
    const zoom = camera.scale * dpr;
    ctx.setTransform(zoom, 0, 0, zoom, canvas.width / 2 - camera.cx * zoom, canvas.height / 2 - camera.cy * zoom);
    paintAreas(ctx, { areas, hasSelection, focus, scale: camera.scale });
    return { canvas, dpr, scale: camera.scale, cx: camera.cx, cy: camera.cy, width: viewport.width, height: viewport.height };
  };
  return (ctx, view) => {
    if (!areas.length && !focus) return undefined;
    const { camera, viewport } = view;
    const dpr = viewport.dpr ?? 1;
    if (!isUsable(view, dpr)) {
      const isZooming = lastScale !== camera.scale;
      lastScale = camera.scale;
      if (isZooming) return paintDirect(ctx, view);
      cache = draw(view, dpr);
    }
    const [width, height] = [cache.canvas.width / dpr, cache.canvas.height / dpr];
    ctx.drawImage(cache.canvas, viewport.width / 2 - width / 2 + (cache.cx - camera.cx) * camera.scale, viewport.height / 2 - height / 2 + (cache.cy - camera.cy) * camera.scale, width, height);
    return undefined;
  };
}

// Nacrtani ili zadati prostor formacije: isprekidana linija; dok se crta, linija je otvorena.
const createAreaOutlinesOverlay = (outlines, next = null) => outlines.reduceRight((below, outline) => createAreaOutlineOverlay(outline, below), next);

function createAreaOutlineOverlay(outline, next = null) {
  if (!outline) return next;
  const path2d = outline.path ? new Path2D(outline.path) : null;
  return (ctx, view) => {
    const { camera, viewport } = view;
    const scale = path2d ? camera.scale : 1;
    ctx.save();
    ctx.lineJoin = 'round';
    if (path2d) {
      ctx.translate(viewport.width / 2 - camera.cx * scale, viewport.height / 2 - camera.cy * scale);
      ctx.scale(scale, scale);
    } else {
      ctx.beginPath();
      outline.points.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](...toScreen(view, point)));
      if (!outline.isOpen) ctx.closePath();
    }
    for (const [color, width, dash] of [[DARK, 6, []], [outline.color, 3, [10, 7]]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width / scale;
      ctx.setLineDash(dash.map((length) => length / scale));
      if (path2d) ctx.stroke(path2d); else ctx.stroke();
    }
    ctx.restore();
    next?.(ctx, view);
  };
}

const overlaps = (left, right) => left.x < right.x + right.w && right.x < left.x + left.w && left.y < right.y + right.h && right.y < left.y + left.h;

// Naziv stoji u najširem dijelu prostora, pomjeren koliko treba da ne zakloni drugi naziv ni oznake jedinica.
function placeLabel({ width, viewport, center, taken }) {
  const steps = [0, -30, 30, -60, 60, -90, 90];
  const options = steps.flatMap((dy) => [0, -width / 2, width / 2].map((dx) => ({
    x: Math.min(viewport.width - width - 6, Math.max(6, center[0] - width / 2 + dx)),
    y: Math.min(viewport.height - LABEL_HEIGHT - 6, Math.max(6, center[1] - LABEL_HEIGHT / 2 + dy)),
    w: width, h: LABEL_HEIGHT, cost: (Math.abs(dx) + Math.abs(dy)) / 400
  })));
  const score = (rect) => taken.reduce((sum, entry) => sum + (overlaps(rect, entry) ? entry.weight : 0), rect.cost);
  return options.map((rect) => ({ rect, score: score(rect) })).sort((left, right) => left.score - right.score)[0].rect;
}

function paintLabels(ctx, view, areas, plates, hasSelection) {
  const taken = plates.map(({ rect }) => ({ ...rect, weight: 1 }));
  const { viewport } = view;
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  [...byImportance(areas)].reverse().filter((area) => area.label).forEach((area) => {
    const center = toScreen(view, [area.label.x, area.label.y]);
    if (center[0] < 0 || center[1] < 0 || center[0] > viewport.width || center[1] > viewport.height) return;
    const rect = placeLabel({ width: Math.ceil(ctx.measureText(area.name).width) + 18, viewport, center, taken });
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

// Pripadnost pokazuje prostor, pa traku ima samo bataljon van svih formacija: isprekidanu.
function paintLooseBar(ctx, rect) {
  const step = rect.w / 5;
  ctx.fillStyle = DARK;
  ctx.fillRect(rect.x - 1, rect.y + rect.h, rect.w + 2, BAR_HEIGHT + 2);
  ctx.fillStyle = LIGHT;
  for (let x = 0; x < rect.w; x += step * 2) ctx.fillRect(rect.x + x, rect.y + rect.h + 1, step, BAR_HEIGHT);
}

// looseIds: jedinice van svih formacija; matchedIds: pogoci filtera i pretrage dobijaju žuti okvir.
function createFormationMarksOverlay({ areas, looseIds = new Set(), matchedIds = null, hasSelection = false }, next = null) {
  return (ctx, view) => {
    const plates = listUnitPlates(view).map(({ entry, rect }) => ({ entry, rect, ids: [entry.nodeId, ...entry.memberIds].map(Number) }));
    ctx.save();
    plates.forEach(({ rect, ids }) => {
      if (ids.some((id) => looseIds.has(id))) paintLooseBar(ctx, rect);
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

export { createAreaOutlinesOverlay, createFormationAreasUnderlay, createFormationMarksOverlay };
