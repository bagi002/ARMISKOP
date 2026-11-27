// Staticni sloj mape (REQ-SW-341): plicak, kopno, drzave, srafura, granice i obala. Kesira se kao
// bitmapa po stepenu zuma (razmjera x2); preveliki stepen se crta vektorski svaki put.
const MAX_CACHE_SIDE = 4096;
const MAX_CACHE_PIXELS = 12000000;
const MAX_CACHED_TIERS = 2;
const HATCH_TILE_PX = 12;
const HATCH_WORLD_SIZE = 1.5;

function createHatchPattern(ctx, holderColor, officialColor) {
  const tile = document.createElement('canvas');
  tile.width = HATCH_TILE_PX;
  tile.height = HATCH_TILE_PX;
  const tileCtx = tile.getContext('2d');
  tileCtx.fillStyle = holderColor;
  tileCtx.fillRect(0, 0, HATCH_TILE_PX, HATCH_TILE_PX);
  tileCtx.fillStyle = officialColor;
  tileCtx.fillRect(0, 0, HATCH_TILE_PX * (0.55 / HATCH_WORLD_SIZE), HATCH_TILE_PX);
  const pattern = ctx.createPattern(tile, 'repeat');
  pattern?.setTransform?.(new DOMMatrix().rotate(45).scale(HATCH_WORLD_SIZE / HATCH_TILE_PX));
  return pattern;
}

// Obod okupirane teritorije (REQ-SW-616): isprekidana crvena linija sa tamnim podmetacem, da se
// front i zauzeto vide i bez citanja srafure.
function paintOccupationEdges(ctx, scene, px) {
  if (!scene.hatches.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 6, 6, 0.7)';
  ctx.lineWidth = px(3.2);
  for (const hatch of scene.hatches) ctx.stroke(hatch.path);
  ctx.strokeStyle = '#ff6b5a';
  ctx.lineWidth = px(1.6);
  ctx.setLineDash([px(6), px(4)]);
  for (const hatch of scene.hatches) ctx.stroke(hatch.path);
  ctx.restore();
}

// ctx je u koordinatama mape; pixelsPerUnit pretvara debljine linija iz piksela.
function paintStaticLayers(ctx, scene, pixelsPerUnit) {
  const px = (value) => value / pixelsPerUnit;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(64, 140, 160, 0.16)';
  ctx.fill(scene.silhouette);
  ctx.strokeStyle = 'rgba(90, 170, 190, 0.14)';
  ctx.lineWidth = px(34);
  ctx.stroke(scene.silhouette);
  ctx.strokeStyle = 'rgba(140, 210, 220, 0.28)';
  ctx.lineWidth = px(10);
  ctx.stroke(scene.silhouette);
  for (const state of scene.states) {
    ctx.fillStyle = state.color;
    ctx.fill(state.path, 'evenodd');
  }
  for (const hatch of scene.hatches) {
    hatch.patterns = hatch.patterns ?? new WeakMap();
    if (!hatch.patterns.has(ctx)) hatch.patterns.set(ctx, createHatchPattern(ctx, hatch.holderColor, hatch.officialColor));
    const pattern = hatch.patterns.get(ctx);
    if (!pattern) continue;
    ctx.fillStyle = pattern;
    ctx.fill(hatch.path, 'evenodd');
  }
  ctx.strokeStyle = 'rgba(12, 18, 16, 0.78)';
  ctx.lineWidth = px(1.2);
  for (const state of scene.states) ctx.stroke(state.path);
  ctx.strokeStyle = '#0a1417';
  ctx.lineWidth = px(2);
  ctx.stroke(scene.silhouette);
  paintOccupationEdges(ctx, scene, px);
}

// Granice opstina / gradu (REQ-SW-696): iscrtavaju se van staticnog kesa da se ukljucuju bez rebuild-a.
function paintCityBorders(ctx, scene, pixelsPerUnit) {
  const borders = scene.cityBorders ?? [];
  if (!borders.length) return;
  const px = (value) => value / pixelsPerUnit;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8, 12, 14, 0.55)';
  ctx.lineWidth = px(1.05);
  ctx.setLineDash([px(3.5), px(2.5)]);
  for (const path of borders) ctx.stroke(path);
  ctx.restore();
}

function resolveTierScale(fitPixelsPerUnit, pixelsPerUnit) {
  const tier = Math.max(0, Math.ceil(Math.log2(pixelsPerUnit / fitPixelsPerUnit) - 1e-9));
  return { tier, scale: fitPixelsPerUnit * 2 ** tier };
}

function createStaticLayerCache() {
  const tiers = new Map();

  // dpr vraca debljine linija u CSS piksele, isto kao vektorsko crtanje.
  function renderTier(scene, scale, dpr) {
    const box = scene.worldBox;
    const width = Math.ceil(box.width * scale);
    const height = Math.ceil(box.height * scale);
    if (width > MAX_CACHE_SIDE || height > MAX_CACHE_SIDE || width * height > MAX_CACHE_PIXELS) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
    paintStaticLayers(ctx, scene, scale / dpr);
    return canvas;
  }

  // Bitmapa za trazenu gustinu piksela ili null kada se crta vektorski.
  function get(scene, fitPixelsPerUnit, pixelsPerUnit, dpr = 1) {
    const { tier, scale } = resolveTierScale(fitPixelsPerUnit, pixelsPerUnit);
    const key = `${scene.id}:${tier}:${fitPixelsPerUnit.toFixed(4)}`;
    if (!tiers.has(key)) {
      tiers.set(key, renderTier(scene, scale, dpr));
      while (tiers.size > MAX_CACHED_TIERS) tiers.delete(tiers.keys().next().value);
    }
    return tiers.get(key);
  }

  return { get, clear: () => tiers.clear() };
}

export { createStaticLayerCache, paintCityBorders, paintStaticLayers };
