import { worldToScreen } from './mapCamera.js';
import { MAP_FONT_FAMILY } from './mapFonts.js';

// Granica koju je miš uhvatio (REQ-SW-1434): svijetla linija duž cijele zajedničke granice, ručka na mjestu hvatanja i kratka
// poruka uz nju. areas: prostori sa path2d; grip: { pair, point, normal }.
const DARK = 'rgba(10, 12, 9, 0.92)';
const LIGHT = '#f4ecd2';
const GRIP_RADIUS = 13;
const NOTE_FONT = `700 15px ${MAP_FONT_FAMILY}`;
const NOTE_HEIGHT = 26;

// Zajednička granica je dio ruba jednog prostora koji leži uz drugi: svaki rub se crta samo unutar susjeda.
function strokeSharedBorder(ctx, [left, right], color, width) {
  [[left, right], [right, left]].forEach(([inside, other]) => {
    ctx.save();
    ctx.clip(inside.path2d, 'evenodd');
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(other.path2d);
    ctx.restore();
  });
}

function paintGrip(ctx, { x, y }, normal, isDragging) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, GRIP_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = isDragging ? LIGHT : DARK;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isDragging ? DARK : LIGHT;
  ctx.stroke();
  ctx.rotate(Math.atan2(normal.y, normal.x));
  ctx.fillStyle = isDragging ? DARK : LIGHT;
  [1, -1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(side * 9, 0);
    ctx.lineTo(side * 3, -5);
    ctx.lineTo(side * 3, 5);
    ctx.fill();
  });
  ctx.restore();
}

function paintNote(ctx, { viewport }, { x, y }, note) {
  ctx.font = NOTE_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const width = Math.ceil(ctx.measureText(note).width) + 20;
  const left = x + GRIP_RADIUS + 10 + width > viewport.width ? x - GRIP_RADIUS - 10 - width : x + GRIP_RADIUS + 10;
  const top = Math.min(viewport.height - NOTE_HEIGHT - 6, Math.max(6, y - NOTE_HEIGHT / 2));
  ctx.fillStyle = DARK;
  ctx.fillRect(left, top, width, NOTE_HEIGHT);
  ctx.fillStyle = LIGHT;
  ctx.fillText(note, left + 10, top + NOTE_HEIGHT / 2 + 1);
}

function createBorderOverlay({ areas, grip, isDragging = false, note = '' }, next = null) {
  const pair = grip ? grip.pair.map((id) => areas.find((area) => area.id === id && area.path2d)) : [];
  if (!pair.length || pair.some((area) => !area)) return next;
  return (ctx, view) => {
    next?.(ctx, view);
    const { camera, viewport } = view;
    ctx.save();
    ctx.translate(viewport.width / 2 - camera.cx * camera.scale, viewport.height / 2 - camera.cy * camera.scale);
    ctx.scale(camera.scale, camera.scale);
    ctx.lineJoin = 'round';
    strokeSharedBorder(ctx, pair, DARK, 9 / camera.scale);
    strokeSharedBorder(ctx, pair, LIGHT, 5 / camera.scale);
    ctx.restore();
    const at = worldToScreen(camera, viewport, grip.point.x, grip.point.y);
    ctx.save();
    paintGrip(ctx, at, grip.normal, isDragging);
    if (note) paintNote(ctx, view, at, note);
    ctx.restore();
  };
}

export { createBorderOverlay };
