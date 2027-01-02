import {
  TECHNOLOGY_BRANCHES, advanceTechnology, decayScienceCenterXp, resolveScienceEquipmentCost
} from '../../../../shared/science/index.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { run } from '../../config/database.js';
import { recordStateExpense } from '../../repositories/simulationStateExpenseRepository.js';
import { updateScienceCenterXp } from '../../repositories/science/scienceCenterRepository.js';
import { syncTechnologyOwnership } from '../../repositories/science/technologyOwnershipRepository.js';
import { saveTechnology } from '../../repositories/science/technologyRepository.js';
import { chooseGovernmentBranches } from './branchChoiceService.js';
import { loadScienceContext } from './scienceContext.js';

// Oprema se plaća za svakog istraživača i kad kasa ode u minus, kao održavanje univerziteta (REQ-SW-1618).
async function chargeEquipment(centers) {
  for (const center of centers) {
    const cost = resolveScienceEquipmentCost(center.researchers.length);
    if (cost <= 0) continue;
    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [cost, center.upkeepStateId]);
    await recordStateExpense(center.upkeepStateId, STATE_EXPENSE.SCIENCE_EQUIPMENT, cost);
  }
}

// Svaki vlasnik napreduje po granama: pad 1 %, pa poeni njegovih istraživača uvećani za sustizanje.
async function advanceAll(simulationId, context) {
  const research = new Map();
  context.centers.forEach((center) => {
    if (!research.has(center.ownerId)) research.set(center.ownerId, {});
    const byBranch = research.get(center.ownerId);
    byBranch[center.branch] = (byBranch[center.branch] ?? 0) + center.research;
  });
  for (const ownerId of new Set([...context.technology.keys(), ...research.keys()])) {
    const population = context.population.get(ownerId);
    // Vlasnik bez gradova (egzil, ugašena država) nema po čemu računati cijenu: znanje čeka povratak.
    if (!population) continue;
    for (const { key } of TECHNOLOGY_BRANCHES) {
      const points = context.technology.get(ownerId)?.[key]?.points ?? 0;
      const gain = research.get(ownerId)?.[key] ?? 0;
      if (points <= 0 && gain <= 0) continue;
      await saveTechnology(simulationId, ownerId, key,
        advanceTechnology({ points, research: gain, population, bestLevel: context.bestLevels[key] }));
    }
  }
}

// Istraživanje u potezu: premijer bira grane, plaća se oprema, dižu se grane i centri gube XP.
// engineers su oni sa početka poteza, isti po kojima se računa najavljeni trošak opreme.
async function applyTurnScience(simulationId, { engineers = null } = {}) {
  await syncTechnologyOwnership(simulationId);
  const context = await loadScienceContext(simulationId, { engineers });
  if (context.centers.length === 0 && context.technology.size === 0) return;
  await chooseGovernmentBranches(context);
  await chargeEquipment(context.centers);
  await advanceAll(simulationId, context);
  // Pad po energetici sa početka poteza, kao kod fabrika.
  for (const center of context.centers) await updateScienceCenterXp(center.id, decayScienceCenterXp(center.xp, center.decayFactor));
}

export { applyTurnScience };
