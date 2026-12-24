// Kamera Canvas mape (REQ-SW-335): centar u jedinicama mape i razmjera (CSS piksela po jedinici).
// Zum od 1/1,6 do 14x razmjere cijele mape; centar ostaje unutar okvira mape.
const MIN_ZOOM_RATIO = 1 / 1.6;
const MAX_ZOOM_RATIO = 14;
const WHEEL_ZOOM_FACTOR = 1.15;
const BUTTON_ZOOM_FACTOR = 1.3;

function fitCamera(worldBox, viewport) {
  if (!worldBox || !viewport?.width || !viewport?.height) return null;
  return {
    cx: worldBox.x + worldBox.width / 2,
    cy: worldBox.y + worldBox.height / 2,
    scale: Math.min(viewport.width / worldBox.width, viewport.height / worldBox.height)
  };
}

// Početni kadar: sačuvana kamera ili okvir koji mora stati cijel, nikad dalje od cijele mape.
function resolveStartCamera(start, viewport, fitView) {
  if (!start.box) return { cx: start.cx, cy: start.cy, scale: start.zoomRatio * fitView.scale };
  const camera = fitCamera(start.box, viewport);
  return camera.scale <= fitView.scale ? fitView : camera;
}

function clampCamera(camera, worldBox, fitScale) {
  const scale = Math.min(fitScale * MAX_ZOOM_RATIO, Math.max(fitScale * MIN_ZOOM_RATIO, camera.scale));
  return {
    cx: Math.min(worldBox.x + worldBox.width, Math.max(worldBox.x, camera.cx)),
    cy: Math.min(worldBox.y + worldBox.height, Math.max(worldBox.y, camera.cy)),
    scale
  };
}

// DOM pravougaonik uključuje CSS zum. Kamera i renderer koriste piksele prije tog uvećanja.
function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (rect.width ? canvas.clientWidth / rect.width : 1),
    y: (event.clientY - rect.top) * (rect.height ? canvas.clientHeight / rect.height : 1)
  };
}

// Raster prati fizičke piksele prikaza; koordinate kamere ostaju u logičkim pikselima.
function canvasViewport(canvas, devicePixelRatio) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const rect = canvas.getBoundingClientRect();
  const displayScale = width && height ? Math.max(rect.width / width, rect.height / height) : 0;
  return { width, height, dpr: devicePixelRatio * (displayScale || 1) };
}

function screenToWorld(camera, viewport, screenX, screenY) {
  return {
    x: camera.cx + (screenX - viewport.width / 2) / camera.scale,
    y: camera.cy + (screenY - viewport.height / 2) / camera.scale
  };
}

function worldToScreen(camera, viewport, x, y) {
  return {
    x: (x - camera.cx) * camera.scale + viewport.width / 2,
    y: (y - camera.cy) * camera.scale + viewport.height / 2
  };
}

// Tacka mape ispod kursora ostaje na mjestu; factor > 1 uvecava.
function zoomCameraAt(camera, viewport, factor, screenX = viewport.width / 2, screenY = viewport.height / 2) {
  const focus = screenToWorld(camera, viewport, screenX, screenY);
  const scale = camera.scale * factor;
  return {
    cx: focus.x - (screenX - viewport.width / 2) / scale,
    cy: focus.y - (screenY - viewport.height / 2) / scale,
    scale
  };
}

function panCamera(camera, dxPixels, dyPixels) {
  return { ...camera, cx: camera.cx - dxPixels / camera.scale, cy: camera.cy - dyPixels / camera.scale };
}

// Vidljivi pravougaonik mape (za odsjecanje slojeva).
function visibleWorldBox(camera, viewport) {
  const topLeft = screenToWorld(camera, viewport, 0, 0);
  return { minX: topLeft.x, minY: topLeft.y, maxX: topLeft.x + viewport.width / camera.scale, maxY: topLeft.y + viewport.height / camera.scale };
}

export {
  BUTTON_ZOOM_FACTOR,
  WHEEL_ZOOM_FACTOR,
  canvasPoint,
  canvasViewport,
  clampCamera,
  fitCamera,
  panCamera,
  resolveStartCamera,
  screenToWorld,
  visibleWorldBox,
  worldToScreen,
  zoomCameraAt
};
