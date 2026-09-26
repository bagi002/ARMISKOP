import { MAP_CELL_KM2 } from './constants.js';

// Broj celija po drzavi metodom najveceg ostatka; zbir je zaokruzen ukupni km2,
// a svaka drzava sa teritorijom dobija bar jednu celiju.
function allocateCellQuotas(entries, cellKm2 = MAP_CELL_KM2) {
  const positive = entries.filter((entry) => Number(entry.km2) > 0);
  const totalKm2 = positive.reduce((sum, entry) => sum + Number(entry.km2), 0);
  const totalCells = Math.max(positive.length, Math.round(totalKm2 / cellKm2));
  const rows = positive.map((entry, order) => {
    const exact = Number(entry.km2) / cellKm2;
    return { key: entry.key, order, cells: Math.max(1, Math.floor(exact)), remainder: exact - Math.floor(exact) };
  });
  let assigned = rows.reduce((sum, row) => sum + row.cells, 0);
  const byRemainder = [...rows].sort((left, right) => right.remainder - left.remainder || left.order - right.order);

  for (let index = 0; assigned < totalCells; index = (index + 1) % byRemainder.length) {
    byRemainder[index].cells += 1;
    assigned += 1;
  }

  const bySize = [...rows].sort((left, right) => right.cells - left.cells || left.order - right.order);
  for (let index = 0; assigned > totalCells; index = (index + 1) % bySize.length) {
    if (bySize[index].cells > 1) {
      bySize[index].cells -= 1;
      assigned -= 1;
    }
  }

  return new Map(rows.map((row) => [row.key, row.cells]));
}

// Koliko celija preci sa gubitnika na dobitnika tako da obe drzave ostanu sto
// blize svojim km2 (ukupan broj celija se ne menja).
function resolveTransferCellCount({ fromCells, fromKm2, toCells, toKm2, cellKm2 = MAP_CELL_KM2 }) {
  const fromExcess = fromCells - fromKm2 / cellKm2;
  const toDeficit = toKm2 / cellKm2 - toCells;
  return Math.max(0, Math.min(fromCells, Math.round((fromExcess + toDeficit) / 2)));
}

export { allocateCellQuotas, resolveTransferCellCount };
