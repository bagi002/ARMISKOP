// Simboli tipa jedinice (APP-6) u okviru 60x40 (REQ-SW-331). Svaki simbol je lista primitiva koje
// isto crtaju Canvas i SVG: line, rect, ellipse, circle, path (SVG d) i text.
const FRAME_WIDTH = 60;
const FRAME_HEIGHT = 40;
const GLYPH_STROKE = 2;
const CENTER_X = FRAME_WIDTH / 2;
const CENTER_Y = FRAME_HEIGHT / 2;

function line(x1, y1, x2, y2, ink) {
  return { kind: 'line', x1, y1, x2, y2, stroke: ink, width: GLYPH_STROKE };
}

function crossLines(ink) {
  return [line(0, 0, FRAME_WIDTH, FRAME_HEIGHT, ink), line(0, FRAME_HEIGHT, FRAME_WIDTH, 0, ink)];
}

function ellipse(rx, ry, ink) {
  return { kind: 'ellipse', cx: CENTER_X, cy: CENTER_Y, rx, ry, fill: null, stroke: ink, width: GLYPH_STROKE };
}

function dot(cy, r, ink) {
  return { kind: 'circle', cx: CENTER_X, cy, r, fill: ink, stroke: null, width: 0 };
}

const GLYPHS = Object.freeze({
  infantry: (ink) => crossLines(ink),
  motorized: (ink) => [...crossLines(ink), line(CENTER_X, 0, CENTER_X, FRAME_HEIGHT, ink)],
  mechanized: (ink) => [...crossLines(ink), ellipse(15, 8, ink)],
  armored: (ink) => [ellipse(18, 9, ink)],
  artillery: (ink) => [dot(CENTER_Y, 5, ink)],
  air_defense: (ink) => [
    { kind: 'path', d: 'M 14 32 A 16 16 0 0 1 46 32', fill: null, stroke: ink, width: GLYPH_STROKE },
    dot(26, 3.5, ink)
  ],
  aviation: (ink) => [
    { kind: 'path', d: 'M 30 20 C 24 11 14 11 14 20 C 14 29 24 29 30 20 C 36 11 46 11 46 20 C 46 29 36 29 30 20 Z', fill: null, stroke: ink, width: GLYPH_STROKE }
  ],
  helicopter: (ink) => [
    { kind: 'path', d: 'M 15 12 L 45 28 L 45 12 L 15 28 Z', fill: null, stroke: ink, width: GLYPH_STROKE }
  ],
  special: (ink) => [
    { kind: 'text', x: CENTER_X, y: CENTER_Y + 6, text: 'SF', size: 17, weight: 700, fill: ink, anchor: 'middle' }
  ]
});

// Mjesovita formacija: simboli dva dominantna tipa jedan preko drugog; bez tipa nema simbola.
function buildTypeGlyph(unitType, dominantTypes, ink) {
  if (unitType === 'mixed') {
    const types = (dominantTypes ?? []).filter((type) => GLYPHS[type]).slice(0, 2);
    return types.flatMap((type) => GLYPHS[type](ink));
  }
  return GLYPHS[unitType] ? GLYPHS[unitType](ink) : [];
}

export { FRAME_HEIGHT, FRAME_WIDTH, buildTypeGlyph };
