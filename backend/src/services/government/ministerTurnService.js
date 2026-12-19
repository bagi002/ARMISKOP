import { MANAGED_MINISTRIES, planMinistry, summarizeLaborMarket } from '../../../../shared/government/index.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { insertMinistryReport, listSimulationMinistryDirectives } from '../../repositories/simulationMinistryDirectiveRepository.js';
import { buildMinistryInput, loadMinistryContext } from './ministryPlannerInput.js';
import { executeMinistryPlan } from './ministerTurnExecutors.js';
import { redistributeIdleInfrastructureCash, redistributeIdleMinistryCash } from './ministerIdleTransfer.js';

// Potez ministara sa mandatom (REQ-SW-312..314, REQ-SW-1121): posle priliva u kase, pre pada XP-a fabrika/infrastrukture
// i pre obrazovnog poteza (odrzavanje univerziteta). Redom industrija, infrastruktura, obrazovanje.
// Ukljucena opcija radi i bez ministra, preko vrsioca duznosti (REQ-SW-376); izvjestaj tada nema nosioca.
// turn: { states: Map(stateId -> { industryPlan, transfers: Set('od->ka') }), educationStates: Set } za prenose
// zaglavljenog novca u istom potezu (REQ-SW-1121, REQ-SW-749).
function turnStateOf(turn, stateId) {
  if (!turn.states.has(stateId)) turn.states.set(stateId, { industryPlan: null, transfers: new Set() });
  return turn.states.get(stateId);
}

async function redistributeIdle(simulationId, ministry, stateId, input, plan, report, turn) {
  const state = turnStateOf(turn, stateId);
  if (ministry === 'industry') {
    state.industryPlan = plan;
    await redistributeIdleMinistryCash(stateId, ministry, plan, report, { simulationId, transfers: state.transfers });
  }
  if (ministry === 'infrastructure') {
    await redistributeIdleInfrastructureCash(stateId, plan, report, {
      labor: summarizeLaborMarket(input.cities),
      industryPlan: state.industryPlan,
      educationActive: turn.educationStates.has(stateId),
      transfers: state.transfers
    });
  }
}

async function applyMinistryTurn(simulationId, ministry, turnNumber, ministersByPost, turn) {
  const active = await listSimulationMinistryDirectives(simulationId, ministry);
  if (active.length === 0) return;
  const ministers = ministersByPost.get(ministry) ?? new Map();
  const context = await loadMinistryContext(simulationId, ministry);
  for (const { stateId, directive } of active) {
    const input = await buildMinistryInput(ministry, context, stateId);
    const plan = planMinistry(ministry, input, directive);
    const report = await executeMinistryPlan(ministry, simulationId, stateId, input, plan, turnNumber);
    await redistributeIdle(simulationId, ministry, stateId, input, plan, report, turn);
    await insertMinistryReport({ simulationId, stateId, ministry, turnNumber, ministerId: ministers.get(stateId) ?? null, plan: report });
  }
}

async function applyMinisterTurns(simulationId, turnNumber) {
  const ministersByPost = new Map();
  (await listSimulationGovernmentPosts(simulationId)).forEach((post) => {
    if (!ministersByPost.has(post.post)) ministersByPost.set(post.post, new Map());
    ministersByPost.get(post.post).set(post.stateId, post.engineer.id);
  });
  const educationStates = new Set((await listSimulationMinistryDirectives(simulationId, 'education')).map((entry) => entry.stateId));
  const turn = { states: new Map(), educationStates };
  for (const ministry of MANAGED_MINISTRIES) {
    await applyMinistryTurn(simulationId, ministry, turnNumber, ministersByPost, turn);
  }
}

export { applyMinisterTurns };
