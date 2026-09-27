const FALLBACK_UNITS_PER_PIXEL = 0.2;
const STATE_CHAR_WIDTH_EM = 0.62;
const CITY_CHAR_WIDTH_EM = 0.6;
const CITY_LABEL_PX = 11;
const CITY_GAP_PX = 3;
const ZONE_PADDING_PX = 4;

// Zone gradova u SVG jedinicama (isti proracun velicine kao MapCityLayer):
// krug markera i, kad su imena gradova vidljiva, pravougaonik imena iznad markera.
function buildCityLabelObstacles(markers, unitsPerPixel, showCityLabels = false) {
  const scale = unitsPerPixel ?? FALLBACK_UNITS_PER_PIXEL;
  const padding = ZONE_PADDING_PX * scale;
  return markers.map((marker) => {
    const outerRadius = marker.pixelRadius * scale * (marker.isCapital ? 1.6 : 1);
    const obstacle = { x: marker.x, y: marker.y, r: outerRadius + padding, box: null };
    if (showCityLabels && marker.name) {
      const height = CITY_LABEL_PX * scale;
      const width = marker.name.length * CITY_CHAR_WIDTH_EM * height;
      const bottom = marker.y - outerRadius - CITY_GAP_PX * scale;
      obstacle.box = {
        left: marker.x - width / 2 - padding,
        right: marker.x + width / 2 + padding,
        top: bottom - height - padding,
        bottom: bottom + padding
      };
    }
    return obstacle;
  });
}

function labelBox(x, y, name, fontSize) {
  const width = Math.max(3, name.length) * STATE_CHAR_WIDTH_EM * fontSize;
  const height = fontSize * 1.1;
  return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
}

function boxHitsCircle(box, circle) {
  const nearestX = Math.min(Math.max(circle.x, box.left), box.right);
  const nearestY = Math.min(Math.max(circle.y, box.top), box.bottom);
  return (nearestX - circle.x) ** 2 + (nearestY - circle.y) ** 2 < circle.r ** 2;
}

function boxesOverlap(a, b) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function countCollisions(box, obstacles) {
  return obstacles.reduce((count, obstacle) => count
    + (boxHitsCircle(box, obstacle) || (obstacle.box && boxesOverlap(box, obstacle.box)) ? 1 : 0), 0);
}

function buildCandidateOffsets(stepX, stepY, maxShift) {
  const offsets = [];
  for (let row = -6; row <= 6; row += 1) {
    for (let column = -3; column <= 3; column += 1) {
      const dx = column * stepX;
      const dy = row * stepY;
      const distance = Math.hypot(dx, dy);
      if (distance <= maxShift) offsets.push({ dx, dy, distance });
    }
  }
  return offsets.sort((left, right) => left.distance - right.distance);
}

// Polozaj imena drzave koji ne preklapa zone gradova: najbliza slobodna tacka
// unutar dubine drzave, a ako takve nema, tacka sa najmanje preklapanja.
function resolveStateLabelPosition(label, name, fontSize, obstacles) {
  const origin = { x: label.x, y: label.y };
  if (!obstacles?.length || !fontSize) return origin;
  const nearby = obstacles.filter((obstacle) => Math.abs(obstacle.x - label.x) < fontSize * name.length + obstacle.r * 4
    && Math.abs(obstacle.y - label.y) < fontSize * 8 + obstacle.r * 4);
  if (countCollisions(labelBox(label.x, label.y, name, fontSize), nearby) === 0) return origin;

  const depthRadius = (label.depth ?? 0) * 1.5 + 0.9;
  const maxShift = Math.max(depthRadius, fontSize * 2.5);
  const width = Math.max(3, name.length) * STATE_CHAR_WIDTH_EM * fontSize;
  let best = { ...origin, collisions: Infinity };
  for (const { dx, dy } of buildCandidateOffsets(width / 4, fontSize * 0.6, maxShift)) {
    const x = label.x + dx;
    const y = label.y + dy;
    const collisions = countCollisions(labelBox(x, y, name, fontSize), nearby);
    if (collisions === 0) return { x, y };
    if (collisions < best.collisions) best = { x, y, collisions };
  }
  return { x: best.x, y: best.y };
}

export { buildCityLabelObstacles, resolveStateLabelPosition };
