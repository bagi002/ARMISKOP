// Ciljevi ministra prosvjete za naučne centre (REQ-SW-1622).
import { listScienceProjects } from './scienceMinisterPolicy.js';

function apply(plan, entry, goal, reason) {
  if (entry.cost > plan.remaining + 1e-6) return false;
  plan.remaining -= entry.cost;
  plan.actions.push({
    type: entry.type === 'build' ? 'build_center' : 'invest_center', goal, reason, cityId: entry.cityId, cityName: entry.cityName,
    centerId: entry.centerId ?? null, centerName: entry.centerName, universityId: entry.universityId ?? null, xp: entry.xp,
    cost: entry.cost, graduates: 0
  });
  return true;
}

const withPriority = (plan) => plan.cities.map((city) => ({ ...city, isPriority: Boolean(plan.isPriority?.(city.id)) }));

// Čuva nivoe centara u kojima ljudi rade.
function runKeepCenters(plan, goal) {
  listScienceProjects(withPriority(plan)).filter((entry) => entry.type === 'keep')
    .forEach((entry) => apply(plan, entry, goal.key, 'Centar s istraživačima ne pada nivo'));
}

// Najviše jedan novi centar ili nivo centra po potezu.
function runScienceCenters(plan, goal) {
  const best = listScienceProjects(withPriority(plan)).find((entry) => entry.type !== 'keep' && entry.cost <= plan.remaining + 1e-6);
  if (best) apply(plan, best, goal.key, best.type === 'build' ? 'Ima inženjera za novi centar' : 'Centar je pun');
}

export { runKeepCenters, runScienceCenters };
