// Heksagoni sa siljkom na vrhu, "odd-r" raspored redova.
// Smerovi: 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE (kruzni redosled).
const SQRT3 = Math.sqrt(3);
const HALF_SQRT3 = SQRT3 / 2;
const EVEN_ROW_OFFSETS = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const ODD_ROW_OFFSETS = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
const CORNER_OFFSETS = [[HALF_SQRT3, -0.5], [HALF_SQRT3, 0.5], [0, 1], [-HALF_SQRT3, 0.5], [-HALF_SQRT3, -0.5], [0, -1]];
// Ivica prema susedu u smeru d, uvek u istom smeru obilaska oko celije.
const EDGE_CORNERS = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];

function createHexGrid(cols, rows) {
  return { cols, rows, size: cols * rows };
}

function neighborIndex(grid, index, direction) {
  const col = index % grid.cols;
  const row = (index - col) / grid.cols;
  const [dc, dr] = (row & 1 ? ODD_ROW_OFFSETS : EVEN_ROW_OFFSETS)[direction];
  const nextCol = col + dc;
  const nextRow = row + dr;

  if (nextCol < 0 || nextRow < 0 || nextCol >= grid.cols || nextRow >= grid.rows) {
    return -1;
  }

  return nextRow * grid.cols + nextCol;
}

function cellCenterX(grid, index) {
  const col = index % grid.cols;
  const row = (index - col) / grid.cols;
  return SQRT3 * (col + 0.5 * (row & 1)) + HALF_SQRT3;
}

function cellCenterY(grid, index) {
  return 1.5 * Math.floor(index / grid.cols) + 1;
}

function gridBounds(grid) {
  return { width: SQRT3 * (grid.cols + 0.5), height: 1.5 * (grid.rows - 1) + 2 };
}

// Celobrojni kljuc temena: x je umnozak sqrt(3)/2, a y umnozak 1/2.
function vertexKey(x, y) {
  return Math.round(x / HALF_SQRT3) * 131072 + Math.round(y * 2);
}

// Celija ciji je centar najblizi tacki (x, y); -1 van mreze (REQ-SW-341).
function cellAtPoint(grid, x, y) {
  const approxRow = Math.round((y - 1) / 1.5);
  let best = -1;
  let bestDistance = Infinity;
  for (let row = approxRow - 1; row <= approxRow + 1; row += 1) {
    if (row < 0 || row >= grid.rows) continue;
    const approxCol = Math.round((x - HALF_SQRT3) / SQRT3 - 0.5 * (row & 1));
    for (let col = approxCol - 1; col <= approxCol + 1; col += 1) {
      if (col < 0 || col >= grid.cols) continue;
      const index = row * grid.cols + col;
      const distance = Math.hypot(cellCenterX(grid, index) - x, cellCenterY(grid, index) - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
  }
  return bestDistance <= 1 ? best : -1;
}

function isGridMargin(grid, index, margin) {
  const col = index % grid.cols;
  const row = Math.floor(index / grid.cols);
  return col < margin || row < margin || col >= grid.cols - margin || row >= grid.rows - margin;
}

export {
  CORNER_OFFSETS,
  EDGE_CORNERS,
  SQRT3,
  cellCenterX,
  cellAtPoint,
  cellCenterY,
  createHexGrid,
  gridBounds,
  isGridMargin,
  neighborIndex,
  vertexKey
};
