import { EDUCATION_DIRECTIVE_POLICY } from './educationDirectivePolicy.js';
import {
  labelPlanEntries, resolveMinisterBudget, runSurplusStage
} from './ministryDirectiveCore.js';
import { createPlan, GOAL_RUNNERS, runSurplus } from './educationMinisterGoals.js';
import { markUniversitySave, resolveUniversitySavePreview } from './educationMinisterSave.js';

// Planer ministra obrazovanja (REQ-SW-314, REQ-SW-717). cities: [{ id, name, population, isOccupied, ownSharePercent,
// universities: [{ id, name, xp, level }] }]; upkeep: odrzavanje univerziteta u ovom potezu (ministar ga ne dira).
function planEducationMinister({ cities = [], pot = 0, upkeep = 0, directive }) {
  const available = Math.max(0, Math.min(resolveMinisterBudget(directive, pot), pot - directive.reserve - upkeep));
  const plan = createPlan(cities, directive, available);
  const preview = resolveUniversitySavePreview(plan, directive);
  // Kasa manja od cijene: samo cuvanje nivoa, ostatak se skuplja (ne ide u ciljeve ni visak).
  const saveFirst = Boolean(preview && available + 1e-6 < preview.cost);

  if (saveFirst) {
    const keep = directive.goals.find((goal) => goal.key === 'keep_level' && goal.enabled);
    if (keep) GOAL_RUNNERS.keep_level(plan, keep, directive);
    markUniversitySave(plan, preview.target, preview.cost);
  } else {
    for (const goal of directive.goals) {
      if (!goal.enabled || !GOAL_RUNNERS[goal.key]) continue;
      if (plan.remaining > 0) GOAL_RUNNERS[goal.key](plan, goal, directive);
      if (plan.saveForUniversity) break;
    }
    if (!plan.saveForUniversity) {
      runSurplusStage(plan, pot - upkeep, directive, (stage) => runSurplus(stage, directive));
    }
  }

  return {
    pot,
    upkeep,
    available,
    spent: available - plan.remaining,
    remaining: plan.remaining,
    eligibleCityCount: plan.cities.length,
    excludedCityCount: cities.length - plan.cities.length,
    saveForUniversity: plan.saveForUniversity ?? null,
    actions: labelPlanEntries(plan.actions, EDUCATION_DIRECTIVE_POLICY.findGoal),
    skipped: labelPlanEntries(plan.skipped, EDUCATION_DIRECTIVE_POLICY.findGoal)
  };
}

export { planEducationMinister };
