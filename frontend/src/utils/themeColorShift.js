// Pretvaranje zelenih nijansi u paletu teme "Roza" (REQ-SW-234): ton zavisi od svetline zelene boje,
// pa se roza kombinuje sa sljivom (tamne pozadine) i toplom breskvom (svetli detalji).
const GREEN_HUE_MIN = 70;
const GREEN_HUE_MAX = 200;
const GREEN_HUE_CENTER = 145;
const HUE_SPREAD = 0.25;
const MIN_TINT_SATURATION = 0.04;

// [svetlina, ton, mnozilac zasicenosti, minimalna zasicenost]; izmedju tacaka se interpolira.
const PALETTE_STOPS = [
  [0.0, 292, 1.5, 0.12],
  [0.22, 300, 1.6, 0.14],
  [0.42, 328, 1.55, 0.4],
  [0.6, 340, 1.4, 0.5],
  [0.78, 352, 1.15, 0.55],
  [1.0, 12, 1.0, 0.6]
];

const COLOR_PATTERN = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^)]*\)/g;

function parseHex(hex) {
  const digits = hex.slice(1);
  const full = digits.length <= 4 ? [...digits].map((digit) => digit + digit).join('') : digits;
  const channel = (index) => parseInt(full.slice(index * 2, index * 2 + 2), 16);
  return { r: channel(0), g: channel(1), b: channel(2), a: full.length === 8 ? channel(3) / 255 : 1 };
}

function parseRgb(text) {
  const parts = text.slice(text.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.slice(0, 3).some((part) => part.endsWith('%') || Number.isNaN(Number(part)))) return null;
  const alpha = parts[3] === undefined ? 1 : parts[3].endsWith('%') ? Number(parts[3].slice(0, -1)) / 100 : Number(parts[3]);
  return { r: Number(parts[0]), g: Number(parts[1]), b: Number(parts[2]), a: Number.isFinite(alpha) ? alpha : 1 };
}

function rgbToHsl({ r, g, b }) {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: lightness };
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  const hue = max === red ? (green - blue) / delta + (green < blue ? 6 : 0) : max === green ? (blue - red) / delta + 2 : (red - green) / delta + 4;
  return { h: hue * 60, s: saturation, l: lightness };
}

function hslToRgb({ h, s, l }) {
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const segment = (h / 60) % 6;
  const second = chroma * (1 - Math.abs((segment % 2) - 1));
  const [r1, g1, b1] = [[chroma, second, 0], [second, chroma, 0], [0, chroma, second], [0, second, chroma], [second, 0, chroma], [chroma, 0, second]][Math.floor(segment)];
  const offset = l - chroma / 2;
  return { r: Math.round((r1 + offset) * 255), g: Math.round((g1 + offset) * 255), b: Math.round((b1 + offset) * 255) };
}

function resolvePaletteStop(lightness) {
  const upper = PALETTE_STOPS.findIndex((stop) => stop[0] >= lightness);
  if (upper <= 0) return PALETTE_STOPS[Math.max(0, upper)].slice(1);
  const [l0, h0, k0, m0] = PALETTE_STOPS[upper - 1];
  const [l1, h1, k1, m1] = PALETTE_STOPS[upper];
  const t = (lightness - l0) / (l1 - l0);
  const hueDelta = ((h1 - h0 + 540) % 360) - 180;
  return [h0 + hueDelta * t, k0 + (k1 - k0) * t, m0 + (m1 - m0) * t];
}

function shiftColor(color) {
  const hsl = rgbToHsl(color);
  if (hsl.h < GREEN_HUE_MIN || hsl.h > GREEN_HUE_MAX || hsl.s < MIN_TINT_SATURATION) return null;
  const [paletteHue, boost, minimum] = resolvePaletteStop(hsl.l);
  const hue = (paletteHue + (hsl.h - GREEN_HUE_CENTER) * HUE_SPREAD + 360) % 360;
  // Jace zelene dobijaju bar minimalnu zasicenost palete; skoro sive zadrzavaju blag ton.
  const saturation = Math.min(1, Math.max(hsl.s * boost, hsl.s >= 0.2 ? minimum : 0));
  const { r, g, b } = hslToRgb({ h: hue, s: saturation, l: hsl.l });
  return color.a < 1 ? `rgba(${r}, ${g}, ${b}, ${Number(color.a.toFixed(3))})` : `rgb(${r}, ${g}, ${b})`;
}

// Vraca isti string ako u njemu nema zelenih boja.
function shiftGreenColors(value) {
  if (!value || (!value.includes('#') && !value.includes('rgb'))) return value;
  return value.replace(COLOR_PATTERN, (match) => {
    const color = match.startsWith('#') ? parseHex(match) : parseRgb(match);
    return (color && shiftColor(color)) ?? match;
  });
}

export { shiftGreenColors };
