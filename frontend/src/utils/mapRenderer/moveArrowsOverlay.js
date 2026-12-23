import { worldToScreen } from './mapCamera.js';

const SHADOW = 'rgba(10, 16, 14, 0.7)';
const WIDTH = 3;
const HEAD_PX = 13;

function strokeLine(ctx, from, to, color) {
  for (const [strokeStyle, lineWidth] of [[SHADOW, WIDTH + 2.5], [color, WIDTH]]) {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function paintHead(ctx, from, to, color) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  for (const side of [-0.45, 0.45]) ctx.lineTo(to.x - Math.cos(angle + side) * HEAD_PX, to.y - Math.sin(angle + side) * HEAD_PX);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// Strelice predloženog premještanja na karti vojske (REQ-SW-1376, REQ-SW-1377): [{ from, to, color }] u koordinatama mape.
// Pripadnost formaciji pokazuje samo njen prostor (REQ-SW-1432), pa linija bez kretanja na karti nema.
function createMoveArrowsOverlay(moves, next = null) {
  return (ctx, view) => {
    const toScreen = ([x, y]) => worldToScreen(view.camera, view.viewport, x, y);
    ctx.save();
    ctx.lineCap = 'round';
    moves.forEach((move) => {
      const [from, to] = [toScreen(move.from), toScreen(move.to)];
      strokeLine(ctx, from, to, move.color);
      paintHead(ctx, from, to, move.color);
    });
    ctx.restore();
    next?.(ctx, view);
  };
}

export { createMoveArrowsOverlay };
