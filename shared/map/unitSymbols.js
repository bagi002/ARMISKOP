import { isHexColor, mixColors, readableTextColor } from './colors.js';
import { FRAME_HEIGHT, FRAME_WIDTH, buildTypeGlyph } from './unitSymbolGlyphs.js';

// NATO oznaka jedinice (REQ-SW-331, REQ-SW-332): ista geometrija za Canvas mape i SVG pregleda.
// Elementi van okvira koriste OUTER_INK; crtac ga zamjenjuje bojom teksta svoje pozadine.
const OUTER_INK = 'currentColor';
const FALLBACK_COLOR = '#6b7a74';
const ICON_HALO = '#ffffff';
const BATTLE_INK = '#b42318';
const AI_TAG = '#1f4e8c';
const RESERVE_DASH = [5, 3];
const FILL_BAR = { x: 6, y: 57, width: 48, height: 4 };
const ECHELON_CROSSES = [0, 1, 2, 3];

function echelonItems(level) {
  if (!ECHELON_CROSSES.includes(level)) return [];
  const centerX = FRAME_WIDTH / 2;
  const top = -13;
  const bottom = -4;
  if (level === 0) {
    return [-2.5, 2.5].map((offset) => ({
      kind: 'line', x1: centerX + offset, y1: top, x2: centerX + offset, y2: bottom, stroke: OUTER_INK, width: 2
    }));
  }
  const spacing = 9;
  return Array.from({ length: level }, (_, index) => {
    const x = centerX + (index - (level - 1) / 2) * spacing;
    return [
      { kind: 'line', x1: x - 3.5, y1: top, x2: x + 3.5, y2: bottom, stroke: OUTER_INK, width: 2 },
      { kind: 'line', x1: x - 3.5, y1: bottom, x2: x + 3.5, y2: top, stroke: OUTER_INK, width: 2 }
    ];
  }).flat();
}

function battleItems() {
  const swords = [[1, -14, 11, -3], [11, -14, 1, -3]];
  return swords.flatMap(([x1, y1, x2, y2]) => [
    { kind: 'line', x1, y1, x2, y2, stroke: ICON_HALO, width: 4.5 },
    { kind: 'line', x1, y1, x2, y2, stroke: BATTLE_INK, width: 2 }
  ]).concat([
    { kind: 'line', x1: 7, y1: -3.5, x2: 10.5, y2: -7, stroke: BATTLE_INK, width: 1.5 },
    { kind: 'line', x1: 1.5, y1: -7, x2: 5, y2: -3.5, stroke: BATTLE_INK, width: 1.5 }
  ]);
}

function lockItems() {
  return [
    { kind: 'path', d: 'M 52.5 -8 V -11 A 3 3 0 0 1 58.5 -11 V -8', fill: null, stroke: OUTER_INK, width: 1.8 },
    { kind: 'rect', x: 50.5, y: -8.5, w: 10, h: 7.5, rx: 1, fill: OUTER_INK, stroke: null, width: 0 }
  ];
}

function retreatItems() {
  return [{ kind: 'path', d: 'M 13 47 H 2 M 6.5 42.5 L 2 47 L 6.5 51.5', fill: null, stroke: OUTER_INK, width: 2 }];
}

function aiItems() {
  return [
    { kind: 'rect', x: 46, y: 42, w: 14, h: 10, rx: 2, fill: AI_TAG, stroke: ICON_HALO, width: 1 },
    { kind: 'text', x: 53, y: 50, text: 'AI', size: 8, weight: 700, fill: ICON_HALO, anchor: 'middle' }
  ];
}

function resolveFillColor(ratio) {
  if (ratio >= 0.75) return '#2f9e44';
  if (ratio >= 0.4) return '#e8890c';
  return '#d64545';
}

function fillBarItems(ratio) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  return [
    { kind: 'rect', x: FILL_BAR.x, y: FILL_BAR.y, w: FILL_BAR.width, h: FILL_BAR.height, rx: 1, fill: 'rgba(127,127,127,0.35)', stroke: null, width: 0 },
    { kind: 'rect', x: FILL_BAR.x, y: FILL_BAR.y, w: FILL_BAR.width * clamped, h: FILL_BAR.height, rx: 1, fill: resolveFillColor(clamped), stroke: null, width: 0 }
  ];
}

// spec: { unitType, dominantTypes, level, color, number, isReserveGroup,
//         states: { reserve, battle, retreat, ai }, fill }.
// Vraca { box, items } u koordinatama okvira (0,0)-(60,40).
function buildUnitSymbol(spec, { showNumber = true, showFill = false, showEchelon = true } = {}) {
  const color = isHexColor(spec.color) ? spec.color : FALLBACK_COLOR;
  const ink = readableTextColor(color);
  const states = spec.states ?? {};
  const frameOpacity = states.reserve ? 0.5 : 1;
  const frame = {
    kind: 'rect', x: 0, y: 0, w: FRAME_WIDTH, h: FRAME_HEIGHT, rx: 0,
    fill: color, stroke: mixColors(color, '#000000', 0.45), width: 2,
    dash: states.reserve ? RESERVE_DASH : null
  };
  const body = [frame, ...buildTypeGlyph(spec.unitType, spec.dominantTypes, ink)]
    .map((item) => ({ ...item, opacity: frameOpacity }));
  const items = [...body];

  if (showEchelon && !spec.isReserveGroup) items.push(...echelonItems(spec.level));
  if (states.battle) items.push(...battleItems());
  if (states.reserve) items.push(...lockItems());
  if (states.retreat) items.push(...retreatItems());
  if (states.ai) items.push(...aiItems());
  if (showNumber && spec.number) {
    items.push({ kind: 'text', x: FRAME_WIDTH / 2, y: 53, text: String(spec.number), size: 11, weight: 600, fill: OUTER_INK, anchor: 'middle' });
  }
  const hasFill = showFill && spec.fill !== null && spec.fill !== undefined;
  if (hasFill) items.push(...fillBarItems(spec.fill));

  return { box: { x: -2, y: -16, width: 64, height: hasFill ? 79 : 71 }, items };
}

export { OUTER_INK, buildUnitSymbol, resolveFillColor };
