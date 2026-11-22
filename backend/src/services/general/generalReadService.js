import { all } from '../../config/database.js';
import { generalPost, listMandateOptions } from '../../../../shared/government/index.js';
import { GOAL_KINDS, resolveGoalLabel } from '../../../../shared/military/index.js';
import { listMandateReports } from '../../repositories/government/mandateReportRepository.js';
import { listArmyGoals } from '../../repositories/general/generalGoalRepository.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { buildGeneralPreview } from './generalPlanService.js';

// Kartica General (REQ-SW-400, REQ-SW-401): opcije, ciljevi, pregled, izvjestaji i zahtjev za budzet.
async function loadGeneralArmyContext(simulationIdValue, armyIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const [army] = await all(
    `SELECT a.id, a.state_id, a.name, s.is_un_entity FROM simulation_armies a
     INNER JOIN simulation_states s ON s.id = a.state_id WHERE a.simulation_id = ? AND a.id = ?;`,
    [simulationId, armyId]
  );
  if (!army) throw notFoundError('Vojska nije pronadjena u ovoj simulaciji.', 'army_not_found');
  // UN vojska ima AI generala sa ciljevima iz mandata rezolucije (REQ-SW-552).
  return {
    simulationId,
    armyId,
    stateId: Number(army.state_id),
    armyName: army.name,
    isUnArmy: Number(army.is_un_entity) === 1
  };
}

function presentPlan(plan) {
  return {
    actions: (plan?.actions ?? []).map((action) => ({ text: action.reason, type: action.payload?.type ?? action.kind ?? null })),
    skipped: (plan?.skipped ?? []).map((entry) => (typeof entry === 'string' ? entry : entry.text)),
    notes: plan?.notes ?? []
  };
}

async function loadGoalChoices(simulationId, world) {
  const states = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL ORDER BY name ASC;', [simulationId]);
  return {
    kinds: GOAL_KINDS.map((kind) => ({ key: kind.key, label: kind.label })),
    states: states.map((state) => ({ id: Number(state.id), name: state.name })),
    cities: (world?.cities ?? []).map((city) => ({
      id: city.id, name: city.name, holderStateId: world.holderByCell.get(city.cell) ?? null, officialStateId: city.officialStateId
    }))
  };
}

async function getGeneralRecord(simulationIdValue, armyIdValue) {
  const { simulationId, armyId, stateId, armyName, isUnArmy } = await loadGeneralArmyContext(simulationIdValue, armyIdValue);
  const post = generalPost(armyId);
  const preview = await buildGeneralPreview(simulationId, armyId, stateId);
  const options = [];
  for (const option of listMandateOptions(post)) {
    options.push({
      key: option.key,
      label: option.label,
      summary: option.summary,
      paramSpecs: option.paramSpecs ?? [],
      enabled: preview.options[option.key]?.enabled ?? false,
      params: preview.options[option.key]?.params ?? {},
      preview: presentPlan(preview.plans[option.key]),
      reports: await listMandateReports(stateId, option.key, 3, post)
    });
  }
  const goals = await listArmyGoals(armyId);
  return {
    armyId,
    armyName,
    stateId,
    post,
    isUnArmy,
    mandateDriven: Boolean(isUnArmy),
    options,
    goals: goals.map((goal) => ({ ...goal, label: resolveGoalLabel(goal.kind) })),
    sectors: (preview.plans['general.moveFight']?.sectors ?? []).map((sector) => ({
      label: sector.label, mode: sector.mode, threat: Math.round(sector.threat), goalId: sector.goalId
    })),
    budget: preview.budget,
    budgetRequest: preview.budgetRequest,
    choices: await loadGoalChoices(simulationId, preview.world)
  };
}

export { getGeneralRecord, loadGeneralArmyContext };
