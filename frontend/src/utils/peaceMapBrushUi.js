import { findNearestLocal } from './mapEngine.js';
import { collectBrushLocals } from './peaceTerritorySelectionUi.js';

const BRUSH_OPTIONS = [[0, '1 ćelija'], [1, '7 ćelija'], [2, '19 ćelija'], [3, '37 ćelija']];
const HEX_CORNERS = [[0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5], [0, -1]];

function brushLocalsAt(context, point, radius) {
  if (!context || !point) return [];
  const center = findNearestLocal(context.domain, point.x, point.y);
  return center < 0 ? [] : collectBrushLocals(context.domain, center, radius);
}

// Obrisi heksagona cetke ispod kursora (SVG points).
function brushOutlinePolygons(context, locals) {
  if (!context) return [];
  return locals.map((local) => {
    const x = context.domain.x[local];
    const y = context.domain.y[local];
    return { local, points: HEX_CORNERS.map(([dx, dy]) => `${(x + dx).toFixed(3)},${(y + dy).toFixed(3)}`).join(' ') };
  });
}

function isTypingTarget(target) {
  const tag = target?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);
}

export { BRUSH_OPTIONS, brushLocalsAt, brushOutlinePolygons, isTypingTarget };
