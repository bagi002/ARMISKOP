// Najjeftinije uparivanje (mađarski algoritam): costs[i][j] je cijena reda i u koloni j, a redova nema više nego kolona.
// Vraća za svaki red izabranu kolonu. Isti ulaz uvijek daje isti rezultat.
function matchMinCost(costs) {
  const rows = costs.length;
  const columns = costs[0]?.length ?? 0;
  const rowPotential = new Array(rows + 1).fill(0);
  const columnPotential = new Array(columns + 1).fill(0);
  const rowOfColumn = new Array(columns + 1).fill(0);
  for (let row = 1; row <= rows; row += 1) {
    const previous = new Array(columns + 1).fill(0);
    const slack = new Array(columns + 1).fill(Infinity);
    const isUsed = new Array(columns + 1).fill(false);
    let column = 0;
    rowOfColumn[0] = row;
    do {
      isUsed[column] = true;
      const current = rowOfColumn[column];
      let delta = Infinity;
      let next = 0;
      for (let candidate = 1; candidate <= columns; candidate += 1) {
        if (isUsed[candidate]) continue;
        const reduced = costs[current - 1][candidate - 1] - rowPotential[current] - columnPotential[candidate];
        if (reduced < slack[candidate]) {
          slack[candidate] = reduced;
          previous[candidate] = column;
        }
        if (slack[candidate] < delta) {
          delta = slack[candidate];
          next = candidate;
        }
      }
      for (let index = 0; index <= columns; index += 1) {
        if (isUsed[index]) {
          rowPotential[rowOfColumn[index]] += delta;
          columnPotential[index] -= delta;
        } else slack[index] -= delta;
      }
      column = next;
    } while (rowOfColumn[column] !== 0);
    while (column) {
      rowOfColumn[column] = rowOfColumn[previous[column]];
      column = previous[column];
    }
  }
  const result = new Array(rows).fill(-1);
  rowOfColumn.forEach((row, column) => { if (column && row) result[row - 1] = column - 1; });
  return result;
}

export { matchMinCost };
