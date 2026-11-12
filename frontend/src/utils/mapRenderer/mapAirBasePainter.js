import { MAP_KM_PER_UNIT } from '../mapEngine.js';
import { worldToScreen } from './mapCamera.js';
import { layerAlpha } from './mapZoomLevels.js';

// Vazduhoplovne baze (REQ-SW-357): oznaka baze i domet (grad i baza imaju isti radijus). Domet se crta
// na nivou Detalj, a uvijek oko baza izabranih vazduhoplovnih jedinica (view.airRangeCells).
const AIR_BASE_ICON_PX = 8;
const AIR_RANGE_STROKE = 'rgba(126, 200, 255, 0.85)';
const AIR_RANGE_FILL = 'rgba(80, 160, 230, 0.06)';

function strokeRange(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// U koordinatama mape.
function paintAirRanges(ctx, scene, view) {
  const radius = scene.rules.airBaseRadiusKm / MAP_KM_PER_UNIT;
  const alpha = layerAlpha('radii', view.layerRatio);
  const selected = view.airRangePoints ?? [];
  if (alpha <= 0.01 && !selected.length) return;
  ctx.save();
  ctx.lineWidth = 1.4 / view.scale;
  ctx.strokeStyle = AIR_RANGE_STROKE;
  ctx.fillStyle = AIR_RANGE_FILL;
  if (alpha > 0.01) {
    ctx.globalAlpha = alpha * 0.8;
    ctx.setLineDash([10 / view.scale, 6 / view.scale]);
    scene.airBases.forEach((base) => strokeRange(ctx, base.x, base.y, radius));
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.lineWidth = 2 / view.scale;
  selected.forEach((point) => strokeRange(ctx, point.x, point.y, radius));
  ctx.restore();
}

// U pikselima ekrana: romb u boji drzave sa bijelim krstom piste.
function paintAirBases(ctx, scene, view) {
  for (const base of scene.airBases) {
    const point = worldToScreen(view.camera, view.viewport, base.x, base.y);
    const isHovered = view.hover?.kind === 'airBase' && view.hover.airBase.id === base.id;
    const size = AIR_BASE_ICON_PX;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - size);
    ctx.lineTo(point.x + size, point.y);
    ctx.lineTo(point.x, point.y + size);
    ctx.lineTo(point.x - size, point.y);
    ctx.closePath();
    ctx.fillStyle = base.color;
    ctx.fill();
    ctx.strokeStyle = isHovered ? '#ffffff' : '#0b1a24';
    ctx.lineWidth = isHovered ? 2.5 : 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(point.x - size * 0.5, point.y);
    ctx.lineTo(point.x + size * 0.5, point.y);
    ctx.moveTo(point.x, point.y - size * 0.5);
    ctx.lineTo(point.x, point.y + size * 0.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export { AIR_BASE_ICON_PX, paintAirBases, paintAirRanges };
