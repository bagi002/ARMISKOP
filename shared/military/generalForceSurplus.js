import { WEAPON_CATEGORY_ORDER } from '../weapons/unitFormationPolicy.js';
import { resolveFormationGaps } from './generalProcurementPlanner.js';

// Rast iz viska novca (REQ-SW-518): novac vojske iznad sigurnosne rezerve (surplusReserveTurns poteza obaveza)
// je visak; polovina viska placa dodatne nove jedinice po sastavu vojske i iznad cilja susjeda, do
// surplusMaxUnits jedinica u planu. Nove jedinice dizu obaveze, pa se rast sam usporava.
const SURPLUS_SPEND_SHARE = 0.5;

// growth: { surplusGrowth, surplusReserveTurns, surplusMaxUnits, obligations (po potezu) }.
function resolveSurplus(army, growth) {
  if (!growth?.surplusGrowth || !(army.spendable > 0)) return 0;
  return Math.max(0, army.spendable - growth.surplusReserveTurns * Math.max(0, growth.obligations ?? 0));
}

// Cijena kupovine plana po najboljim ponudama (Rezerva i ugovori se oduzimaju).
function resolvePlanCost(army, weapons) {
  const gaps = resolveFormationGaps({ ...army, forceWeapons: weapons });
  return WEAPON_CATEGORY_ORDER.reduce((sum, category) => sum + gaps[category] * (army.offers?.[category]?.price ?? 0), 0);
}

// resolvePlan(minUnits) -> { units, weapons }. Plan se siri jedinicu po jedinicu dok ga visak placa.
function growWithSurplus(army, plan, growth, resolvePlan) {
  const budget = resolveSurplus(army, growth) * SURPLUS_SPEND_SHARE;
  if (budget <= 0 || !army.offers || !army.pendingByCategory || !army.reserveCounts) return { plan, grown: false };
  let best = plan;
  for (let count = plan.units.length + 1; count <= growth.surplusMaxUnits; count += 1) {
    const next = resolvePlan(count);
    if (next.units.length < count || resolvePlanCost(army, next.weapons) > budget) break;
    best = next;
  }
  return { plan: best, grown: best !== plan };
}

export { SURPLUS_SPEND_SHARE, growWithSurplus, resolvePlanCost, resolveSurplus };
