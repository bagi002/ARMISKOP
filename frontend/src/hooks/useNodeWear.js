import { useMemo } from 'react';
import { listRenewalStacks } from '../utils/armyReviewUi';
import { buildWeaponWear } from '../utils/armyWearUi';
import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';

// Oprema za obnovu u izabranom čvoru (REQ-SW-1502, REQ-SW-1503): zbir po kategoriji i serije koje spisak pokazuje kada je izbor
// „Za obnovu“ uključen. filter je iz adrese: null je isključeno, ključ kategorije samo ta kategorija, a sve ostalo cijeli čvor.
// nodeStacks su pojedinačne serije: objedinjeni red spiska ima prosječno stanje, pa bi sakrio pohabani dio.
function useNodeWear(nodeStacks, currentYear, filter) {
  const category = armyCategoryLabels.find(({ value }) => value === filter) ?? null;
  const wear = useMemo(() => buildWeaponWear(nodeStacks, currentYear), [nodeStacks, currentYear]);
  const ids = useMemo(() => new Set(listRenewalStacks(nodeStacks, currentYear)
    .filter((stack) => !category || stack.category === category.value).map(({ id }) => Number(id))), [nodeStacks, currentYear, category]);
  return { wear, ids, category, isActive: Boolean(filter) };
}

export default useNodeWear;
