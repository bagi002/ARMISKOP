import { readableTextColor } from '../mapEngine.js';
import { resolveLabelFontSize } from '../mapLabelSizing.js';
import { buildCityLabelObstacles, resolveStateLabelPosition } from '../mapLabelAvoidance.js';
import { worldToScreen } from './mapCamera.js';
import { layerAlpha } from './mapZoomLevels.js';

// Imena drzava, gradova i rijeka u pikselima ekrana (REQ-SW-340); imena drzava zaobilaze gradove.
const FONT_FAMILY = '"Open Sans", "Segoe UI", sans-serif';
const CITY_LABEL_PX = 11;

function paintText(ctx, text, x, y, { size, weight = 600, fill, halo, italic = false }) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT_FAMILY}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = halo;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function paintStateLabels(ctx, scene, view) {
  const unitsPerPixel = 1 / view.scale;
  const showCityLabels = view.showCities && layerAlpha('cityLabels', view.layerRatio) > 0.5;
  const obstacles = view.showCities ? buildCityLabelObstacles(scene.cities, unitsPerPixel, showCityLabels) : null;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const state of scene.states) {
    if (!state.label || !state.name) continue;
    const fontSize = resolveLabelFontSize(state.label, state.name, unitsPerPixel)
      ?? (state.key === view.highlightKey ? 11 * unitsPerPixel : null);
    if (!fontSize) continue;
    const position = resolveStateLabelPosition(state.label, state.name, fontSize, obstacles);
    const point = worldToScreen(view.camera, view.viewport, position.x, position.y);
    const fill = readableTextColor(state.color);
    ctx.globalAlpha = view.highlightKey && view.highlightKey !== state.key ? 0.35 : 1;
    paintText(ctx, state.name, point.x, point.y, {
      size: fontSize * view.scale,
      fill,
      halo: fill === '#ffffff' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.45)'
    });
  }
  ctx.globalAlpha = 1;
}

function paintCityLabels(ctx, scene, view) {
  if (!view.showCities) return;
  const alpha = layerAlpha('cityLabels', view.layerRatio);
  const capitalAlpha = Math.max(alpha, layerAlpha('cities', view.layerRatio));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const city of scene.cities) {
    const cityAlpha = city.isCapital ? capitalAlpha : alpha;
    if (cityAlpha <= 0.01 || !city.name) continue;
    const point = worldToScreen(view.camera, view.viewport, city.x, city.y);
    ctx.globalAlpha = cityAlpha;
    const offset = city.pixelRadius * (city.isCapital ? 1.6 : 1) + 3;
    paintText(ctx, city.name, point.x, point.y - offset, { size: CITY_LABEL_PX, fill: '#f4f1e6', halo: 'rgba(10, 16, 14, 0.85)' });
  }
  ctx.globalAlpha = 1;
}

function paintRiverLabels(ctx, scene, view) {
  const alpha = layerAlpha('riverNames', view.layerRatio);
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const label of scene.riverLabels) {
    const point = worldToScreen(view.camera, view.viewport, label.x, label.y);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(label.angle);
    paintText(ctx, label.name, 0, -6, { size: 11, weight: 500, fill: '#bfe3f5', halo: 'rgba(8, 30, 44, 0.8)', italic: true });
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export { paintCityLabels, paintRiverLabels, paintStateLabels };
