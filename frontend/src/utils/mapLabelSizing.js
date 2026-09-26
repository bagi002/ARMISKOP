const CHAR_WIDTH_EM = 0.58;
const MIN_READABLE_PX = 9;
const BASE_MAX_PX = 13;

// Velicina imena u SVG jedinicama: ime mora stati u unutrasnjost drzave, a na
// ekranu ostaje citljivo i nikada ogromno. null znaci da se ime ne prikazuje
// dok korisnik ne zumira.
function resolveLabelFontSize(label, name, unitsPerPixel) {
  const radius = label.depth * 1.5 + 0.9;
  const chars = Math.max(3, name.length);
  const fitSize = Math.min(radius * 0.9, (radius * 2.3) / (chars * CHAR_WIDTH_EM));
  if (!unitsPerPixel) return Math.min(fitSize, 4);

  const maxPx = BASE_MAX_PX + Math.min(5, Math.sqrt(label.cellCount) / 12);
  const fitPx = fitSize / unitsPerPixel;
  if (fitPx < MIN_READABLE_PX) return null;
  return Math.min(fitPx, maxPx) * unitsPerPixel;
}

export { resolveLabelFontSize };
