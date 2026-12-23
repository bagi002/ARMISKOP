import { paintDecorLayers } from './mapDecorPainter.js';
import { paintCityLabels, paintRiverLabels, paintStateLabels } from './mapLabelPainter.js';
import { paintAirBases, paintAirRanges } from './mapAirBasePainter.js';
import { paintBattles, paintCities, paintFog, paintHighlight, paintRadii } from './mapMarkerPainter.js';
import { paintUnits } from './mapUnitPainter.js';
import { paintResponsibilityZone } from './responsibilityZonePainter.js';
import { paintCityBorders, paintStaticLayers } from './mapStaticLayer.js';

// Redoslijed slojeva jednog kadra mape (REQ-SW-335, REQ-SW-341). Scena i kamera stizu kroz view, pa isti kod crta
// i platno i sacuvani sloj prelaza izmedju dva stanja (REQ-SW-1378).
function applyWorldTransform(ctx, { camera, viewport }) {
  const { width, height, dpr } = viewport;
  const scale = camera.scale * dpr;
  ctx.setTransform(scale, 0, 0, scale, (width / 2 - camera.cx * camera.scale) * dpr, (height / 2 - camera.cy * camera.scale) * dpr);
}

function applyScreenTransform(ctx, { viewport }) {
  ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
}

function paintWorld(ctx, view, staticCache) {
  const { scene, camera, viewport: { dpr } } = view;
  applyWorldTransform(ctx, view);
  const bitmap = staticCache.get(scene, view.fitScale * dpr, camera.scale * dpr, dpr);
  if (bitmap) {
    const box = scene.worldBox;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bitmap, box.x, box.y, box.width, box.height);
  } else {
    paintStaticLayers(ctx, scene, camera.scale);
  }
  if (view.showDecor !== false) paintDecorLayers(ctx, scene, view);
  if (view.showCityBorders) paintCityBorders(ctx, scene, camera.scale);
  paintFog(ctx, scene, camera.scale);
  paintHighlight(ctx, scene, view.highlightKey, camera.scale);
  paintResponsibilityZone(ctx, view.zone, camera.scale);
  paintRadii(ctx, scene, view);
  paintAirRanges(ctx, scene, view);
}

function paintPlaces(ctx, view) {
  const { scene } = view;
  applyScreenTransform(ctx, view);
  // Površine ispod gradova i jedinica (područja formacija, REQ-SW-1375).
  view.underlay?.(ctx, view);
  paintCities(ctx, scene, view);
  paintAirBases(ctx, scene, view);
  if (view.showDecor !== false) paintRiverLabels(ctx, scene, view);
  paintStateLabels(ctx, scene, view);
  paintCityLabels(ctx, scene, view);
}

// Sve ispod jedinica i bitaka: to se u prelazu ne mijenja iz kadra u kadar.
function paintMapBase(ctx, view, staticCache) {
  paintWorld(ctx, view, staticCache);
  paintPlaces(ctx, view);
}

function paintMapFrame(ctx, view, staticCache) {
  paintMapBase(ctx, view, staticCache);
  paintUnits(ctx, view.scene, view);
  paintBattles(ctx, view.scene, view);
  // Sloj alata (npr. editor detalja) u pikselima ekrana.
  if (!view.overlay) return;
  ctx.save();
  view.overlay(ctx, view);
  ctx.restore();
}

export { applyScreenTransform, applyWorldTransform, paintMapBase, paintMapFrame };
