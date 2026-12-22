// Podaci karte na površini „Formacije“ (REQ-SW-1361): linije pripadnosti, strelice prijedloga i početni kadar.
const FRAME_MARGIN = 1.3;
// Karta na ovom ekranu je široka i niska; fitCamera je tada ograničen visinom.
const FRAME_ASPECT = 2.2;
const MAX_FRAME_ZOOM = 6;

// Linija ide od svake jedinice do težišta njene formacije; formacija sa jednom jedinicom je nema.
function buildFormationLinks({ rows, nodeById, highlightIds, positions }) {
  if (!positions) return [];
  const rowById = new Map(rows.map((row) => [row.id, row]));
  return rows.flatMap((row) => {
    const parent = rowById.get(row.parentId);
    const node = nodeById.get(row.id);
    if (row.kind !== 'unit' || parent?.kind !== 'formation' || !parent.center || parent.unitCount < 2 || node?.x === undefined) return [];
    return [{ from: [node.x, node.y], to: positions.toMap(parent.center), isSelected: highlightIds.has(row.id) }];
  });
}

function buildMoveArrows(moves, acceptedIds, positions) {
  if (!positions) return [];
  return moves.filter((move) => acceptedIds.has(move.memberId) && move.to).map((move) => ({ from: positions.toMap(move.from), to: positions.toMap(move.to) }));
}

// Kadar obuhvata sve date tačke; zumRatio je odnos prema prikazu cijele mape.
function resolveFrame(points, worldBox, key) {
  if (!points.length || !worldBox) return null;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const visibleWidth = Math.max(worldBox.width, worldBox.height * FRAME_ASPECT);
  const ratio = Math.min(visibleWidth / Math.max(1, (maxX - minX) * FRAME_MARGIN), worldBox.height / Math.max(1, (maxY - minY) * FRAME_MARGIN));
  return { key, x: (minX + maxX) / 2, y: (minY + maxY) / 2, zoomRatio: Math.max(1, Math.min(MAX_FRAME_ZOOM, ratio)) };
}

export { buildFormationLinks, buildMoveArrows, resolveFrame };
