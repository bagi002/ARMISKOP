const HISTORY_LIMIT = 80;

function createHistory(present) {
  return { past: [], present, future: [] };
}

function pushHistory(history, nextPresent) {
  if (nextPresent === history.present) return history;
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: nextPresent,
    future: []
  };
}

// Izmena bez novog koraka istorije (npr. tokom prevlacenja ili dopuna iz racunanja).
function replacePresent(history, nextPresent) {
  return nextPresent === history.present ? history : { ...history, present: nextPresent };
}

function undoHistory(history) {
  if (history.past.length === 0) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future]
  };
}

function redoHistory(history) {
  if (history.future.length === 0) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1)
  };
}

function pairKey(left, right) {
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

function toggleWish(wishes, left, right) {
  const key = pairKey(left, right);
  const exists = wishes.some(([a, b]) => pairKey(a, b) === key);
  return exists ? wishes.filter(([a, b]) => pairKey(a, b) !== key) : [...wishes, [left, right]];
}

function clampPoint(point) {
  return { x: Math.min(1, Math.max(0, point.x)), y: Math.min(1, Math.max(0, point.y)) };
}

function anchorsEqual(left, right) {
  const leftKeys = Object.keys(left);
  if (leftKeys.length !== Object.keys(right).length) return false;
  return leftKeys.every((key) => right[key] && right[key].x === left[key].x && right[key].y === left[key].y);
}

export {
  anchorsEqual,
  clampPoint,
  createHistory,
  pairKey,
  pushHistory,
  redoHistory,
  replacePresent,
  toggleWish,
  undoHistory
};
