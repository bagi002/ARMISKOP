import { worldToScreen } from './mapCamera.js';

const LINK_SHADOW = 'rgba(10, 16, 14, 0.7)';

function strokeLine(ctx, from, to, { color, width, dash = [] }) {
  for (const [strokeStyle, lineWidth] of [[LINK_SHADOW, width + 2.5], [color, width]]) {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dash);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function paintArrow(ctx, from, to, color) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  for (const side of [-0.45, 0.45]) ctx.lineTo(to.x - Math.cos(angle + side) * 13, to.y - Math.sin(angle + side) * 13);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// Pripadnost na karti (REQ-SW-1361, REQ-SW-1362): linija od svake jedinice do težišta njene formacije, izabrana
// formacija istaknuta, a strelica pokazuje predloženo pregrupisavanje. links: [{ from, to, color, isSelected }], moves: [{ from, to, color }].
function createFormationLinksOverlay({ links = [], moves = [] }, next = null) {
  return (ctx, view) => {
    const toScreen = ([x, y]) => worldToScreen(view.camera, view.viewport, x, y);
    ctx.save();
    ctx.lineCap = 'round';
    [...links].sort((left, right) => Number(left.isSelected) - Number(right.isSelected)).forEach((link) => {
      strokeLine(ctx, toScreen(link.from), toScreen(link.to), { color: link.color, width: link.isSelected ? 3 : 1.25 });
    });
    moves.forEach((move) => {
      const [from, to] = [toScreen(move.from), toScreen(move.to)];
      strokeLine(ctx, from, to, { color: move.color, width: 3, dash: [8, 6] });
      paintArrow(ctx, from, to, move.color);
    });
    ctx.restore();
    next?.(ctx, view);
  };
}

export { createFormationLinksOverlay };
