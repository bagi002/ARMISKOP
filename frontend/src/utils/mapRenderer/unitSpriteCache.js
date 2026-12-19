import { paintUnitSymbol, resolvePlateRect } from './unitSymbolCanvas.js';

// Gotove slicice oznaka (REQ-SW-341): sjenke i desetak poteza po oznaci su skupi, pa se ista oznaka nacrta jednom,
// a pri svakom pomjeranju mape samo se kopira.
const SPRITE_PAD_PX = 10;
const MAX_SPRITES = 800;
const spritesByScene = new WeakMap();

function paintShadowed(ctx, symbol, placement) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 1;
  paintUnitSymbol(ctx, symbol, { ...placement, plate: true });
  ctx.restore();
}

// Natpis i broj mogu biti siri od podloge, pa se slicica siri prema tekstu.
function spriteSize(symbol, scale) {
  const rect = resolvePlateRect(symbol, { x: 0, y: 0, scale });
  const textWidth = Math.max(0, ...symbol.items.filter((item) => item.kind === 'text').map((item) => item.text.length * item.size * scale));
  const halfWidth = Math.max(-rect.x, rect.x + rect.w, textWidth / 2) + SPRITE_PAD_PX;
  return { left: halfWidth, top: -rect.y + SPRITE_PAD_PX, width: halfWidth * 2, height: rect.h + SPRITE_PAD_PX * 2 };
}

function createSprite(symbol, scale, dpr) {
  const size = spriteSize(symbol, scale);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(size.width * dpr);
  canvas.height = Math.ceil(size.height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintShadowed(ctx, symbol, { x: size.left, y: size.top, scale });
  return { canvas, left: size.left, top: size.top };
}

function drawUnitSprite(ctx, scene, { symbol, spriteKey }, { x, y, scale, dpr }) {
  if (typeof document === 'undefined') {
    paintShadowed(ctx, symbol, { x, y, scale });
    return;
  }
  const sprites = spritesByScene.get(scene) ?? new Map();
  spritesByScene.set(scene, sprites);
  const key = `${dpr}|${scale}|${spriteKey}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    if (sprites.size >= MAX_SPRITES) {
      paintShadowed(ctx, symbol, { x, y, scale });
      return;
    }
    sprite = createSprite(symbol, scale, dpr);
    if (!sprite) {
      paintShadowed(ctx, symbol, { x, y, scale });
      return;
    }
    sprites.set(key, sprite);
  }
  // Na cijeli piksel ekrana, da kopija ostane ostra.
  const snap = (value) => Math.round(value * dpr) / dpr;
  ctx.drawImage(sprite.canvas, snap(x - sprite.left), snap(y - sprite.top), sprite.canvas.width / dpr, sprite.canvas.height / dpr);
}

// Font mape stize poslije prvog crtanja: slicice sa zamjenskim slovima se odbacuju (REQ-SW-951).
function clearUnitSprites(scene) {
  if (scene) spritesByScene.delete(scene);
}

export { clearUnitSprites, drawUnitSprite };
