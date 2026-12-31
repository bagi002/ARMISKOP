import { useMemo } from 'react';
import { listRenewalStacks } from '../utils/armyReviewUi';
import { buildWeaponWear } from '../utils/armyWearUi';
import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';

// Oprema za obnovu u izabranom čvoru (REQ-SW-1502, REQ-SW-1503): zbir po kategoriji i serije koje spisak pokazuje kada je izbor
// „Za obnovu“ uključen. filter je iz adrese: null je isključeno, ključ kategorije samo ta kategorija, a sve ostalo cijeli čvor.
// nodeStacks su pojedinačne serije bez osnovne Rezerve (listFieldStacks, REQ-SW-1514): objedinjeni red spiska ima prosječno stanje, pa bi sakrio pohabani dio.
function useNodeWear(nodeStacks, marketPoints, filter) {
  const category = armyCategoryLabels.find(({ value }) => value === filter) ?? null;
  const wear = useMemo(() => buildWeaponWear(nodeStacks, marketPoints), [nodeStacks, marketPoints]);
  const ids = useMemo(() => new Set(listRenewalStacks(nodeStacks, marketPoints)
    .filter((stack) => !category || stack.category === category.value).map(({ id }) => Number(id))), [nodeStacks, marketPoints, category]);
  return { wear, ids, category, isActive: Boolean(filter) };
}

export default useNodeWear;
