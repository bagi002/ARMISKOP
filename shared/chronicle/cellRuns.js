// Sažeti zapis ćelija mape za izdanje Hronike (REQ-SW-1381): umjesto hiljada brojeva čuvaju se nizovi istih vrijednosti.
// `packValues` -> [broj ponavljanja, vrijednost, ...]; `packRanges` -> [prva ćelija, dužina, ...].
function packValues(values) {
  const runs = [];
  for (const value of values ?? []) {
    if (runs.length && runs[runs.length - 1] === value) runs[runs.length - 2] += 1;
    else runs.push(1, value);
  }
  return runs;
}

function unpackValues(runs) {
  const values = [];
  for (let index = 0; index + 1 < (runs?.length ?? 0); index += 2) {
    for (let count = 0; count < runs[index]; count += 1) values.push(runs[index + 1]);
  }
  return values;
}

function packRanges(cells) {
  const ranges = [];
  for (const cell of cells ?? []) {
    const size = ranges.length;
    if (size && ranges[size - 2] + ranges[size - 1] === cell) ranges[size - 1] += 1;
    else ranges.push(cell, 1);
  }
  return ranges;
}

function unpackRanges(ranges) {
  const cells = [];
  for (let index = 0; index + 1 < (ranges?.length ?? 0); index += 2) {
    for (let offset = 0; offset < ranges[index + 1]; offset += 1) cells.push(ranges[index] + offset);
  }
  return cells;
}

export { packRanges, packValues, unpackRanges, unpackValues };
