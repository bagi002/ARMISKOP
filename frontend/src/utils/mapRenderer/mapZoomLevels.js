// Tri nivoa zuma i postepen prelaz slojeva (REQ-SW-340). Nivo zavisi od odnosa razmjere i razmjere
// cijele mape; svaki sloj ulazi kroz providnost u svom rasponu, ne naglo.
const ZOOM_LEVELS = Object.freeze([
  { key: 'continent', label: 'Kontinent', maxRatio: 2.2, minUnitLevel: 2 },
  { key: 'region', label: 'Region', maxRatio: 5, minUnitLevel: 1 },
  { key: 'detail', label: 'Detalj', maxRatio: Infinity, minUnitLevel: 0 }
]);

// [pocetak, puna vidljivost] u odnosu zuma.
const LAYER_FADES = Object.freeze({
  cities: [1.5, 2.2],
  cityLabels: [1.9, 2.6],
  rivers: [1.6, 2.3],
  roads: [1.7, 2.4],
  railways: [1.9, 2.6],
  waves: [2.4, 3.6],
  forestPatches: [2, 3],
  forests: [4.4, 5.6],
  settlements: [4.4, 5.6],
  riverNames: [4.8, 6],
  radii: [4.8, 6]
});

function smoothStep(value) {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function layerAlpha(layerKey, zoomRatio) {
  const fade = LAYER_FADES[layerKey];
  if (!fade) return 1;
  return smoothStep((zoomRatio - fade[0]) / (fade[1] - fade[0]));
}

function resolveZoomLevel(zoomRatio) {
  return ZOOM_LEVELS.find((level) => zoomRatio < level.maxRatio) ?? ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
}

export { LAYER_FADES, ZOOM_LEVELS, layerAlpha, resolveZoomLevel };
