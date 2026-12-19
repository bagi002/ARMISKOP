import { EXILE_AI_ACTIONS } from '../../../../shared/government/scenarioExileAiRules.js';
import { checkScenarioExileAction, findMovementHostId } from './scenarioExileAiGate.js';

// Odgovor matične države na zahtjev vlade u egzilu (ustanak / formiranje jedinice). Podrazumijevano odobrava;
// scenarijska AI pravila (REQ-SW-1279) mogu odbiti dok uslov scenarija nije ispunjen (samo AI pokrovitelj).
async function decideScenarioExileConsent(simulationId, decision) {
  const payload = decision.payload ?? {};
  const uprising = decision.kind === 'exile_uprising_approval';
  const hostId = uprising ? Number(payload.targetStateId) : await findMovementHostId(simulationId, Number(payload.movementStateId));
  const accepted = uprising
    ? { accept: true, reason: 'saglasnost matične države' }
    : { accept: true, reason: 'matična država odobrava formiranje jedinice' };
  if (!hostId) return accepted;
  const action = uprising ? EXILE_AI_ACTIONS.UPRISING : EXILE_AI_ACTIONS.UNITS;
  const verdict = await checkScenarioExileAction(simulationId, decision.stateId, hostId, action);
  return verdict.allowed ? accepted : { accept: false, reason: verdict.reason };
}

export { decideScenarioExileConsent };
