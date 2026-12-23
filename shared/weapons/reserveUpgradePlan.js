import { resolveWeaponUnitPoints } from './weaponPoints.js';

// Šta bi donijela zamjena slabijeg naoružanja jačim iz Rezerve (REQ-SW-478, REQ-SW-1435). Isti redoslijed kao na serveru:
// jedinica po jedinica, najslabiji komad za najjači iste kategorije, dok je onaj iz Rezerve jači. Zamijenjen komad ide u
// Rezervu kroz prelaz, pa ne može odmah u drugu jedinicu.
const POINTS_EPSILON = 1e-6;

const toPool = (stacks) => (stacks ?? [])
  .filter((stack) => !stack.transitKind && Number(stack.quantity) > 0)
  .map((stack) => ({ name: stack.name, category: stack.category, quantity: Number(stack.quantity), points: resolveWeaponUnitPoints(stack) }));

const pick = (pool, category, isBetter) => pool.reduce((best, stack) => (
  stack.category === category && stack.quantity > 0 && (!best || isBetter(stack.points, best.points)) ? stack : best), null);

// Jedinica preko tablice ne prima komade te kategorije, pa je server preskače.
const isOverCapacity = (unit, category) => (unit.capacity ?? []).some((row) => row.category === category && Number(row.excess) > 0);

const canUpgrade = (unit) => unit.zone !== 'reserve' && !unit.zonePhase;

// units: jedinice čvora sa weaponStacks i zone, istim redom kojim ih server obilazi. Vraća zamjene grupisane po paru naoružanja.
function planReserveUpgrade({ units, reserveStacks, category = null }) {
  const reserve = toPool(reserveStacks);
  const swaps = new Map();
  units.filter(canUpgrade).forEach((unit) => {
    const own = toPool(unit.weaponStacks);
    const categories = [...new Set(own.map((stack) => stack.category))].filter((entry) => (!category || entry === category) && !isOverCapacity(unit, entry));
    categories.forEach((entry) => {
      for (;;) {
        const weakest = pick(own, entry, (left, right) => left < right);
        const best = pick(reserve, entry, (left, right) => left > right);
        if (!weakest || !best || best.points <= weakest.points + POINTS_EPSILON) return;
        const quantity = Math.min(weakest.quantity, best.quantity);
        const key = [entry, weakest.name, best.name, weakest.points, best.points].join('|');
        const swap = swaps.get(key) ?? { key, category: entry, from: { name: weakest.name, points: weakest.points }, to: { name: best.name, points: best.points }, quantity: 0, gain: 0, unitIds: new Set() };
        swap.quantity += quantity;
        swap.gain += quantity * (best.points - weakest.points);
        swap.unitIds.add(Number(unit.id));
        swaps.set(key, swap);
        weakest.quantity -= quantity;
        best.quantity -= quantity;
      }
    });
  });
  const list = [...swaps.values()].map(({ unitIds, ...swap }) => ({ ...swap, unitCount: unitIds.size })).sort((left, right) => right.gain - left.gain);
  return { swaps: list, quantity: list.reduce((sum, swap) => sum + swap.quantity, 0), gain: list.reduce((sum, swap) => sum + swap.gain, 0) };
}

export { planReserveUpgrade };
