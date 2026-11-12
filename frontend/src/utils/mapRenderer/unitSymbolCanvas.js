import { OUTER_INK } from '../mapEngine.js';

// Ista geometrija NATO oznake na Canvas-u mape (REQ-SW-334). (x, y) je centar okvira 60x40,
// scale pretvara jedinice okvira u piksele; outerInk zamjenjuje boju elemenata van okvira.
function resolveColor(value, outerInk) {
  return value === OUTER_INK ? outerInk : value;
}

function tracePrimitive(ctx, item) {
  ctx.beginPath();
  switch (item.kind) {
    case 'rect':
      if (item.rx && ctx.roundRect) ctx.roundRect(item.x, item.y, item.w, item.h, item.rx);
      else ctx.rect(item.x, item.y, item.w, item.h);
      return null;
    case 'line':
      ctx.moveTo(item.x1, item.y1);
      ctx.lineTo(item.x2, item.y2);
      return null;
    case 'ellipse':
      ctx.ellipse(item.cx, item.cy, item.rx, item.ry, 0, 0, Math.PI * 2);
      return null;
    case 'circle':
      ctx.arc(item.cx, item.cy, item.r, 0, Math.PI * 2);
      return null;
    case 'path':
      return new Path2D(item.d);
    default:
      return null;
  }
}

function paintItem(ctx, item, outerInk) {
  ctx.globalAlpha = item.opacity ?? 1;
  if (item.kind === 'text') {
    ctx.font = `${item.weight ?? 400} ${item.size}px "Open Sans", "Segoe UI", sans-serif`;
    ctx.textAlign = item.anchor === 'middle' ? 'center' : 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = resolveColor(item.fill, outerInk);
    ctx.fillText(item.text, item.x, item.y);
    return;
  }
  const path = tracePrimitive(ctx, item);
  if (item.fill) {
    ctx.fillStyle = resolveColor(item.fill, outerInk);
    if (path) ctx.fill(path); else ctx.fill();
  }
  if (item.stroke && item.width > 0) {
    ctx.strokeStyle = resolveColor(item.stroke, outerInk);
    ctx.lineWidth = item.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(item.dash ?? []);
    if (path) ctx.stroke(path); else ctx.stroke();
    ctx.setLineDash([]);
  }
}

function paintUnitSymbol(ctx, symbol, { x, y, scale, outerInk = '#e8eeec' }) {
  ctx.save();
  ctx.translate(x - 30 * scale, y - 20 * scale);
  ctx.scale(scale, scale);
  for (const item of symbol.items) paintItem(ctx, item, outerInk);
  ctx.restore();
}

export { paintUnitSymbol };
