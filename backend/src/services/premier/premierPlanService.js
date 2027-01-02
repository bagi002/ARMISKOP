import { PREMIER_POST, PREMIER_RUN_ORDER } from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { executePremierBudget, planPremierBudget } from './premierBudgetService.js';
import {
  executePremierAppoint, executePremierStrategy, executePremierTuning, planPremierAppoint, planPremierStrategy, planPremierTuning
} from './premierCabinetService.js';
import { executePremierPeace, planPremierPeace } from './premierPeaceService.js';
import { executePremierWar, planPremierWar } from './premierWarService.js';
import { loadPremierWorld } from './premierWorldService.js';

// Planovi i izvrsioci opcija premijera (REQ-SW-410): isti planovi za pregled i za obracun.
const PREMIER_HANDLERS = Object.freeze({
  'premier.appoint': { plan: planPremierAppoint, execute: executePremierAppoint },
  'premier.strategy': { plan: planPremierStrategy, execute: executePremierStrategy },
  'premier.budget': { plan: planPremierBudget, execute: executePremierBudget },
  'premier.tuneMinisters': { plan: planPremierTuning, execute: executePremierTuning },
  'premier.war': { plan: planPremierWar, execute: executePremierWar },
  'premier.peace': { plan: planPremierPeace, execute: executePremierPeace }
});

async function loadPremierOptions(stateId) {
  const options = {};
  for (const key of PREMIER_RUN_ORDER) {
    const state = await loadMandateOptionState(stateId, key, PREMIER_POST);
    options[key] = { enabled: state.enabled, params: state.params };
  }
  return options;
}

async function planPremierOption(key, world, options, turnNumber, context = {}) {
  if (!world) return { actions: [], skipped: ['UN nema premijera.'], notes: [] };
  return PREMIER_HANDLERS[key].plan(world, options[key].params, turnNumber, context);
}

// Pregled "sta bih uradio sledeceg poteza" za panel mandata premijera (REQ-SW-417, REQ-SW-423).
async function buildPremierPreview(simulationId, stateId) {
  const options = await loadPremierOptions(stateId);
  const world = await loadPremierWorld(simulationId, stateId);
  const turnNumber = (await findSimulationTurnNumber(simulationId)) + 1;
  const preview = {};
  for (const key of PREMIER_RUN_ORDER) {
    try {
      const plan = await planPremierOption(key, world, options, turnNumber, { preview: true });
      preview[key] = {
        actions: plan.actions.map((action) => ({ text: action.reason })),
        skipped: (plan.skipped ?? []).map((entry) => (typeof entry === 'string' ? entry : entry.text)),
        notes: plan.notes ?? []
      };
    } catch (error) {
      preview[key] = { actions: [], skipped: [`Greška pregleda: ${error.message}`], notes: [] };
    }
  }
  return preview;
}

export { PREMIER_HANDLERS, buildPremierPreview, loadPremierOptions, planPremierOption };
