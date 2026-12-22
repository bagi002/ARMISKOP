import { fitCamera, visibleWorldBox } from './mapCamera.js';
import { paintDecorLayers } from './mapDecorPainter.js';
import { paintCityLabels, paintRiverLabels, paintStateLabels } from './mapLabelPainter.js';
import { paintAirBases, paintAirRanges } from './mapAirBasePainter.js';
import { paintBattles, paintCities, paintFog, paintHighlight, paintRadii } from './mapMarkerPainter.js';
import { paintUnits } from './mapUnitPainter.js';
import { paintResponsibilityZone } from './responsibilityZonePainter.js';
import { whenMapFontReady } from './mapFonts.js';
import { pickMapTarget } from './mapPick.js';
import { clearUnitSprites } from './unitSpriteCache.js';
import { createStaticLayerCache, paintCityBorders, paintStaticLayers } from './mapStaticLayer.js';
import { resolveMinUnitLevel, resolveZoomLevel } from './mapZoomLevels.js';

// MapRenderer (REQ-SW-335): setScene, setCamera, setOptions, resize, render, pick, getView, destroy.
// Scena moze nositi fogPath (magla rata, REQ-SW-616). Opcije: highlightKey, hover, showCities, minLayerRatio, overlay(ctx, view) za alate editora, underlay(ctx, view) ispod jedinica i zone (zona odgovornosti, REQ-SW-1246).
// Ostatak aplikacije zna samo za ovaj interfejs, pa se Canvas 2D moze zamijeniti (npr. WebGL)
// bez promjene drugih paketa. Crta se samo kada se nesto promijeni (requestAnimationFrame).
function createCanvasMapRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const staticCache = createStaticLayerCache();
  let scene = null;
  let camera = null;
  let viewport = { width: 0, height: 0, dpr: 1 };
  let options = { highlightKey: null, hover: null, showCities: true, showDecor: true, showCityBorders: false, minLayerRatio: 0, overlay: null, underlay: null, zone: null };
  let frame = 0;
  let destroyed = false;

  function buildView() {
    if (!scene || !camera || !viewport.width || !viewport.height) return null;
    const fit = fitCamera(scene.worldBox, viewport);
    const zoomRatio = camera.scale / fit.scale;
    return {
      scene,
      camera,
      viewport,
      scale: camera.scale,
      fitScale: fit.scale,
      zoomRatio,
      // Editor detalja (minLayerRatio) prikazuje slojeve detalja i pri manjem zumu.
      layerRatio: Math.max(zoomRatio, options.minLayerRatio ?? 0),
      level: { ...resolveZoomLevel(zoomRatio), minUnitLevel: resolveMinUnitLevel(zoomRatio, options.unitDepth) },
      visible: visibleWorldBox(camera, viewport),
      ...options
    };
  }

  function paintWorld(view) {
    const { dpr } = viewport;
    const scale = camera.scale * dpr;
    ctx.setTransform(scale, 0, 0, scale, (viewport.width / 2 - camera.cx * camera.scale) * dpr, (viewport.height / 2 - camera.cy * camera.scale) * dpr);
    const bitmap = staticCache.get(scene, view.fitScale * dpr, scale, dpr);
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

  function paintScreen(view) {
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    // Površine ispod gradova i jedinica (područja formacija, REQ-SW-1375).
    view.underlay?.(ctx, view);
    paintCities(ctx, scene, view);
    paintAirBases(ctx, scene, view);
    if (view.showDecor !== false) paintRiverLabels(ctx, scene, view);
    paintStateLabels(ctx, scene, view);
    paintCityLabels(ctx, scene, view);
    paintUnits(ctx, scene, view);
    paintBattles(ctx, scene, view);
    // Sloj alata (npr. editor detalja) u pikselima ekrana.
    if (view.overlay) {
      ctx.save();
      view.overlay(ctx, view);
      ctx.restore();
    }
  }

  function render() {
    frame = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const view = buildView();
    if (!view) return;
    paintWorld(view);
    paintScreen(view);
  }

  function requestRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  whenMapFontReady(() => {
    if (destroyed) return;
    clearUnitSprites(scene);
    requestRender();
  });

  return {
    setScene(nextScene) {
      scene = nextScene;
      staticCache.clear();
      requestRender();
    },
    setCamera(nextCamera) {
      camera = nextCamera;
      requestRender();
    },
    setOptions(nextOptions) {
      options = { ...options, ...nextOptions };
      requestRender();
    },
    resize(width, height, dpr = 1) {
      viewport = { width, height, dpr };
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      staticCache.clear();
      requestRender();
    },
    render,
    pick(screenX, screenY, options = {}) {
      const view = buildView();
      return view ? pickMapTarget(view, screenX, screenY, options) : null;
    },
    getView: buildView,
    destroy() {
      destroyed = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      staticCache.clear();
    }
  };
}

export { createCanvasMapRenderer };
