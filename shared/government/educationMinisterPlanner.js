import { EDUCATION_DIRECTIVE_POLICY } from './educationDirectivePolicy.js';
import {
  labelPlanEntries, resolveMinisterBudget, runSurplusStage
} from './ministryDirectiveCore.js';
import { createPlan, GOAL_RUNNERS, runSurplus } from './educationMinisterGoals.js';

// Planer ministra obrazovanja (REQ-SW-314). cities: [{ id, name, population, isOccupied, ownSharePercent,
// universities: [{ id, name, xp, level }] }]; upkeep: odrzavanje univerziteta u ovom potezu (ministar ga ne dira).
function planEducationMinister({ cities = [], pot = 0, upkeep = 0, directive }) {
  const available = Math.max(0, Math.min(resolveMinisterBudget(directive, pot), pot - directive.reserve - upkeep));
  const plan = createPlan(cities, directive, available);
  directive.goals.filter((goal) => goal.enabled && GOAL_RUNNERS[goal.key]).forEach((goal) => {
    if (plan.remaining > 0) GOAL_RUNNERS[goal.key](plan, goal, directive);
  });
  runSurplusStage(plan, pot - upkeep, directive, (stage) => runSurplus(stage, directive));
  return {
    pot,
    upkeep,
    available,
    spent: available - plan.remaining,
    remaining: plan.remaining,
    eligibleCityCount: plan.cities.length,
    excludedCityCount: cities.length - plan.cities.length,
    actions: labelPlanEntries(plan.actions, EDUCATION_DIRECTIVE_POLICY.findGoal),
    skipped: labelPlanEntries(plan.skipped, EDUCATION_DIRECTIVE_POLICY.findGoal)
  };
}

export { planEducationMinister };
