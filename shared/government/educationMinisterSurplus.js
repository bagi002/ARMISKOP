import {
  MAX_UNIVERSITY_XP_PER_ACTION,
  UNIVERSITY_XP_POINT_COST,
  resolveUniversityBuildCost
} from '../education/universityPolicy.js';
import { describeLabor } from './laborMarketPolicy.js';
import { SURPLUS_GOAL } from './ministryDirectiveCore.js';

const SURPLUS_UNIVERSITY_LEVEL = 30;
const SURPLUS_UNIVERSITY_POPULATION = 10000;

// Ulaganje viska (REQ-SW-506): nivoi univerziteta preko praga cilja, pa univerziteti i u manjim gradovima.
function runWiderGrowth(plan, directive, goalKey, label, runMoreGraduates) {
  runMoreGraduates(plan, { key: goalKey, threshold: SURPLUS_UNIVERSITY_LEVEL }, directive);
  if (plan.remaining <= 0) return;
  const building = new Set(plan.actions.filter((action) => action.type === 'build').map((action) => action.cityId));
  plan.cities
    .filter((city) => !city.isOccupied && city.universities.length === 0 && !building.has(city.id)
      && city.population >= SURPLUS_UNIVERSITY_POPULATION)
    .sort((left, right) => right.population - left.population)
    .forEach((city) => plan.build(city, resolveUniversityBuildCost(0), goalKey, `${label}: grad bez univerziteta (${city.population} stanovnika)`));
}

// Djelimicni XP ka sledecem nivou: pun nivo cesto ne stane u ostatak 25% kase (REQ-SW-549).
function runPartialSurplusXp(plan, { xpToLevelUp, maxSteps }) {
  for (let step = 0; step < maxSteps && plan.remaining >= UNIVERSITY_XP_POINT_COST; step += 1) {
    const best = plan.universities
      .filter((uni) => uni.level < SURPLUS_UNIVERSITY_LEVEL)
      .map((uni) => {
        const need = xpToLevelUp(uni);
        const xp = Math.min(need, Math.floor(plan.remaining / UNIVERSITY_XP_POINT_COST), MAX_UNIVERSITY_XP_PER_ACTION);
        return { uni, xp };
      })
      .filter((entry) => entry.xp > 0)
      .sort((left, right) => left.uni.level - right.uni.level
        || left.uni.id - right.uni.id)[0];
    if (!best) break;
    if (!plan.invest(best.uni, best.xp, SURPLUS_GOAL, `Višak kase: djelimični XP ka nivou ${best.uni.level + 1}`)) break;
  }
}

function runSurplus(plan, directive, runMoreGraduates, helpers) {
  runWiderGrowth(plan, directive, SURPLUS_GOAL, 'Višak kase', runMoreGraduates);
  if (plan.remaining >= UNIVERSITY_XP_POINT_COST) runPartialSurplusXp(plan, helpers);
}

// Manjak radnika (REQ-SW-522): bez nezaposlenih rast trazi inzenjere (racionalizacija, produktivnost), ne nove fabrike.
function runLaborShortage(plan, goal, directive, runMoreGraduates) {
  if (plan.labor.residents <= 0 || plan.labor.unemploymentPercent > goal.threshold) {
    plan.skip(goal.key, `Tržište rada: ${describeLabor(plan.labor)}, iznad praga ${goal.threshold}%.`);
    return;
  }
  runWiderGrowth(plan, directive, goal.key, `Manjak radnika (${describeLabor(plan.labor)})`, runMoreGraduates);
}

export {
  SURPLUS_UNIVERSITY_LEVEL,
  SURPLUS_UNIVERSITY_POPULATION,
  runLaborShortage,
  runPartialSurplusXp,
  runSurplus,
  runWiderGrowth
};
