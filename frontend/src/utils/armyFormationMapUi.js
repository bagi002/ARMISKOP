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

// Kadar obuhvata sve date tačke; zumRatio je odnos prema prikazu cijele mape.
function resolveFrame(points, worldBox, key, aspect = FRAME_ASPECT) {
  if (!points.length || !worldBox) return null;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const visibleWidth = Math.max(worldBox.width, worldBox.height * aspect);
  const ratio = Math.min(visibleWidth / Math.max(1, (maxX - minX) * FRAME_MARGIN), worldBox.height / Math.max(1, (maxY - minY) * FRAME_MARGIN));
  return { key, x: (minX + maxX) / 2, y: (minY + maxY) / 2, zoomRatio: Math.max(1, Math.min(MAX_FRAME_ZOOM, ratio)) };
}

export { buildFormationLinks, buildMoveArrows, resolveFrame };
