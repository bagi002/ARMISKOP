import { MANAGED_MINISTRIES, planMinistry } from '../../../../shared/government/index.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { insertMinistryReport, listSimulationMinistryDirectives } from '../../repositories/simulationMinistryDirectiveRepository.js';
import { buildMinistryInput, loadMinistryContext } from './ministryPlannerInput.js';
import { executeMinistryPlan } from './ministerTurnExecutors.js';
import { redistributeIdleMinistryCash } from './ministerIdleTransfer.js';

// Potez ministara sa mandatom (REQ-SW-312..314, REQ-SW-532): posle priliva u kase, pre pada XP-a fabrika/infrastrukture
// i pre obrazovnog poteza (odrzavanje univerziteta). Redom industrija, infrastruktura, obrazovanje.
// Ukljucena opcija radi i bez ministra, preko vrsioca duznosti (REQ-SW-376); izvjestaj tada nema nosioca.
async function applyMinistryTurn(simulationId, ministry, turnNumber, ministersByPost) {
  const active = await listSimulationMinistryDirectives(simulationId, ministry);
  if (active.length === 0) return;
  const ministers = ministersByPost.get(ministry) ?? new Map();
  const context = await loadMinistryContext(simulationId, ministry);
  for (const { stateId, directive } of active) {
    const input = await buildMinistryInput(ministry, context, stateId);
    const plan = planMinistry(ministry, input, directive);
    const report = await executeMinistryPlan(ministry, simulationId, stateId, input, plan, turnNumber);
    if (ministry === 'industry') {
      await redistributeIdleMinistryCash(stateId, ministry, plan, report, { simulationId });
    }
    await insertMinistryReport({ simulationId, stateId, ministry, turnNumber, ministerId: ministers.get(stateId) ?? null, plan: report });
  }
}

async function applyMinisterTurns(simulationId, turnNumber) {
  const ministersByPost = new Map();
  (await listSimulationGovernmentPosts(simulationId)).forEach((post) => {
    if (!ministersByPost.has(post.post)) ministersByPost.set(post.post, new Map());
    ministersByPost.get(post.post).set(post.stateId, post.engineer.id);
  });
  for (const ministry of MANAGED_MINISTRIES) {
    await applyMinistryTurn(simulationId, ministry, turnNumber, ministersByPost);
  }
}

export { applyMinisterTurns };
