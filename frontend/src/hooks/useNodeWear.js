import { useMemo } from 'react';
import { listRenewalStacks } from '../utils/armyReviewUi';
import { buildWeaponWear } from '../utils/armyWearUi';
import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';

// Oprema za obnovu u izabranom čvoru (REQ-SW-1502, REQ-SW-1503): zbir po kategoriji i serije koje spisak pokazuje kada je izbor
// „Za obnovu“ uključen. filter je iz adrese: null je isključeno, ključ kategorije samo ta kategorija, a sve ostalo cijeli čvor.
// fix (REQ-SW-1518) sužava taj izbor na ono što modernizacija još popravlja („upgrade“) ili na ono što se može samo zamijeniti („replace“).
// nodeStacks su pojedinačne serije bez osnovne Rezerve (listFieldStacks, REQ-SW-1514): objedinjeni red spiska ima prosječno stanje, pa bi sakrio pohabani dio.
function useNodeWear(nodeStacks, marketPoints, filter, fix = null) {
  const category = armyCategoryLabels.find(({ value }) => value === filter) ?? null;
  const wear = useMemo(() => buildWeaponWear(nodeStacks, marketPoints), [nodeStacks, marketPoints]);
  const idsByFix = useMemo(() => {
    const all = listRenewalStacks(nodeStacks, marketPoints)
      .filter((stack) => !category || stack.category === category.value).map(({ id }) => Number(id));
    return {
      all: new Set(all),
      upgrade: new Set(all.filter((id) => !wear.deadEndIds.has(id))),
      replace: new Set(all.filter((id) => wear.deadEndIds.has(id)))
    };
  }, [nodeStacks, marketPoints, category, wear]);
  const activeFix = filter && (fix === 'upgrade' || fix === 'replace') ? fix : null;
  return { wear, idsByFix, ids: idsByFix[activeFix ?? 'all'], fix: activeFix, category, isActive: Boolean(filter) };
}

export default useNodeWear;
