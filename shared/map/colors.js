const MAP_PALETTE = [
  '#c8553d', '#2f6f9f', '#5b8e3e', '#8a5a9e', '#d08a2e', '#2e8b85', '#b23a5b', '#6d7f2c',
  '#4a5fa8', '#a8623a', '#3f8f63', '#9c4f86', '#c2a33a', '#577590', '#8f3d3d', '#43aa8b',
  '#7b6d8d', '#b5763c', '#3d7ea6', '#8c9a3b'
];

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function isHexColor(value) {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex([red, green, blue]) {
  const clamp = (channel) => Math.max(0, Math.min(255, Math.round(channel)));
  return `#${[red, green, blue].map((channel) => clamp(channel).toString(16).padStart(2, '0')).join('')}`;
}

function mixColors(left, right, weight) {
  const a = hexToRgb(left);
  const b = hexToRgb(right);
  return rgbToHex(a.map((channel, index) => channel + (b[index] - channel) * weight));
}

// Nijanse boje konfederacije za clanice: od tamnije ka svetlijoj.
function shadeColor(baseColor, index, count) {
  if (count <= 1) return baseColor;
  const position = index / (count - 1);
  return position < 0.5
    ? mixColors(baseColor, '#000000', (0.5 - position) * 0.5)
    : mixColors(baseColor, '#ffffff', (position - 0.5) * 0.7);
}

function pickPaletteColor(usedColors, order) {
  const used = new Set([...usedColors].map((color) => color.toLowerCase()));
  const free = MAP_PALETTE.find((color) => !used.has(color));
  if (free) return free;
  return mixColors(MAP_PALETTE[order % MAP_PALETTE.length], '#ffffff', 0.25 + (Math.floor(order / MAP_PALETTE.length) % 3) * 0.15);
}

// Boje za nove drzave: zadata boja se zadrzava, ostale dobijaju slobodnu boju
// iz palete, a clanice nijanse boje svoje konfederacije.
function resolveCreationColors(states) {
  const used = new Set(states.filter((state) => isHexColor(state.color)).map((state) => state.color.toLowerCase()));
  return states.map((state, order) => {
    const color = isHexColor(state.color) ? state.color.toLowerCase() : pickPaletteColor(used, order);
    used.add(color);
    const members = state.memberStates ?? [];
    return {
      color,
      memberColors: members.map((member, index) => (isHexColor(member.color)
        ? member.color.toLowerCase()
        : shadeColor(color, index, members.length)))
    };
  });
}

function readableTextColor(hex) {
  const [red, green, blue] = hexToRgb(isHexColor(hex) ? hex : '#777777');
  return red * 0.299 + green * 0.587 + blue * 0.114 > 150 ? '#1b1f24' : '#ffffff';
}

export { MAP_PALETTE, isHexColor, mixColors, pickPaletteColor, readableTextColor, resolveCreationColors, shadeColor };
