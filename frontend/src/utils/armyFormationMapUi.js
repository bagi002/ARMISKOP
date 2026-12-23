// Podaci karte na površini „Formacije“ (REQ-SW-1361): linije pripadnosti, strelice prijedloga i početni kadar.
const FRAME_MARGIN = 1.3;
// Karta uz Spisak je široka i niska; fitCamera je tada ograničen visinom.
const FRAME_ASPECT = 2.2;
const MAX_FRAME_ZOOM = 6;

// Linija ide od svake jedinice do težišta njene formacije, u boji formacije; formacija sa jednom jedinicom je nema.
function buildFormationLinks({ layout, highlightIds, positions }) {
  if (!positions) return [];
  return layout.filter((entry) => entry.members.length > 1).flatMap((entry) => entry.members.map((member) => ({
    from: positions.toMap(member), to: positions.toMap(entry.center), color: entry.color, isSelected: highlightIds.has(member.id)
  })));
}

function buildMoveArrows(moves, acceptedIds, positions) {
  if (!positions) return [];
  return moves.filter((move) => acceptedIds.has(move.memberId) && move.to).map((move) => ({ from: positions.toMap(move.from), to: positions.toMap(move.to), color: move.color }));
}

const NO_INSETS = Object.freeze({ top: 0, right: 0, bottom: 0 });

// Kadar obuhvata sve date tačke; zumRatio je odnos prema prikazu cijele mape. insets su dijelovi platna ispod ploče i alatki
// (REQ-SW-1417): tačke se smještaju u slobodni dio, da nijedna jedinica ne počne ispod njih.
function resolveFrame(points, worldBox, key, aspect = FRAME_ASPECT, insets = NO_INSETS) {
  if (!points.length || !worldBox) return null;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const visibleWidth = Math.max(worldBox.width, worldBox.height * aspect);
  const freeWidth = visibleWidth * (1 - insets.right);
  const freeHeight = worldBox.height * (1 - insets.top - insets.bottom);
  const ratio = Math.min(freeWidth / Math.max(1, (maxX - minX) * FRAME_MARGIN), freeHeight / Math.max(1, (maxY - minY) * FRAME_MARGIN));
  const zoomRatio = Math.max(1, Math.min(MAX_FRAME_ZOOM, ratio));
  return {
    key, zoomRatio,
    x: (minX + maxX) / 2 + (insets.right / 2) * (visibleWidth / zoomRatio),
    y: (minY + maxY) / 2 - ((insets.top - insets.bottom) / 2) * (worldBox.height / zoomRatio)
  };
}

export { buildFormationLinks, buildMoveArrows, resolveFrame };
