import { fitCamera, visibleWorldBox } from './mapCamera.js';
import { whenMapFontReady } from './mapFonts.js';
import { pickMapTarget } from './mapPick.js';
import { paintMapFrame } from './mapScenePainter.js';
import { createMapTransition } from './mapTransitionPainter.js';
import { clearUnitSprites } from './unitSpriteCache.js';
import { createStaticLayerCache } from './mapStaticLayer.js';
import { resolveMinUnitLevel, resolveZoomLevel } from './mapZoomLevels.js';

// MapRenderer (REQ-SW-335): setScene, setCamera, setOptions, resize, render, pick, getView, destroy.
// Scena moze nositi fogPath (magla rata, REQ-SW-616). Opcije: highlightKey, hover, showCities, minLayerRatio, overlay(ctx, view) za alate editora, underlay(ctx, view) ispod jedinica i zone (zona odgovornosti, REQ-SW-1246).
// Ostatak aplikacije zna samo za ovaj interfejs, pa se Canvas 2D moze zamijeniti (npr. WebGL)
// bez promjene drugih paketa. Crta se samo kada se nesto promijeni (requestAnimationFrame).
// playTransition({ fromScene, areas, onEnd }) pusta prelaz sa starog stanja na trenutnu scenu (REQ-SW-1378): samo tada se crta
// svaki kadar. Svaka promjena kamere ga prekida; onEnd dobija 'done' ili 'interrupted'. stopTransition ga gasi bez javljanja.
function createCanvasMapRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const staticCache = createStaticLayerCache();
  let scene = null;
  let camera = null;
  let cameraKey = null;
  let viewport = { width: 0, height: 0, dpr: 1 };
  let options = { highlightKey: null, hover: null, showCities: true, showDecor: true, showCityBorders: false, minLayerRatio: 0, overlay: null, underlay: null, zone: null };
  let frame = 0;
  let destroyed = false;
  let transition = null;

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

  // Srediste i odnos zuma: ostaju isti kada se prozor promijeni, a mapa ne pomjeri.
  function describeCamera() {
    const fit = scene && camera ? fitCamera(scene.worldBox, viewport) : null;
    return fit ? [camera.cx, camera.cy, camera.scale / fit.scale].map((value) => value.toFixed(4)).join('|') : null;
  }

  function endTransition(reason) {
    const { onEnd } = transition;
    transition = null;
    onEnd?.(reason);
  }

  function render(now = performance.now()) {
    frame = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const view = buildView();
    if (!view) return;
    if (transition?.player.paint(ctx, view, now, staticCache)) {
      requestRender();
      return;
    }
    paintMapFrame(ctx, view, staticCache);
    if (transition) endTransition('done');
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
      transition = null;
      staticCache.clear();
      requestRender();
    },
    setCamera(nextCamera) {
      camera = nextCamera;
      const before = cameraKey;
      cameraKey = describeCamera();
      // Ista kamera poslije promjene velicine prozora nije pomjeranje mape.
      if (transition && before !== null && before !== cameraKey) endTransition('interrupted');
      requestRender();
    },
    playTransition({ onEnd = null, ...input }) {
      transition = { player: createMapTransition(input), onEnd };
      requestRender();
    },
    stopTransition() {
      if (!transition) return;
      transition = null;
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
      transition?.player.invalidate();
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
      transition = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      staticCache.clear();
    }
  };
}

export { createCanvasMapRenderer };
