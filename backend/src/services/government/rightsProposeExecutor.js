import { findLatestRightsDemand } from '../../repositories/confederation/rightsAnswerRepository.js';
import { describeRightsDemand, normalizeMemberRules } from '../../../../shared/confederation/index.js';
import { findMandateOption, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { findConfederationMembership } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { insertPendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { conflictError } from '../warErrors.js';

// Potvrda predloga uslova clanice → zahtjev premijeru KF (REQ-SW-662).
async function executeConfederationRightsPropose(simulationId, decision) {
  const membership = await findConfederationMembership(simulationId, decision.stateId);
  if (!membership || membership.confederationId !== Number(decision.payload?.confederationId)) {
    throw conflictError('Vise nisi clanica te konfederacije.', 'confederation_member_missing');
  }
  const previous = await findLatestRightsDemand(simulationId, membership.confederationId, decision.stateId);
  if (previous?.status === 'pending') {
    throw conflictError('Konfederacija još odlučuje o prethodnom zahtjevu.', 'confederation_rights_demand_pending');
  }
  const contributionPercent = decision.payload?.contributionPercent ?? null;
  let rules = null;
  if (decision.payload?.rules) {
    const normalized = normalizeMemberRules(decision.payload.rules);
    if (normalized.error) throw conflictError(normalized.error, 'confederation_rules_invalid');
    // Autonomiju u spoljnim poslovima KF odobrava u pravilima republika, ne kroz zahtjev (REQ-SW-909).
    rules = { ...normalized.rules };
    delete rules.foreignAutonomy;
  }
  if (contributionPercent === null && !rules) {
    throw conflictError('Predlog mora imati doprinos ili prava.', 'confederation_propose_empty');
  }
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const memberName = decision.payload?.memberName ?? membership.name;
  const confederationName = decision.payload?.confederationName ?? membership.name;
  const request = { contributionPercent, rules };
  const optionKey = 'foreign.consent';
  if (!findMandateOption(optionKey)) throw conflictError(`Nepoznata opcija mandata: ${optionKey}`, 'mandate_missing');
  await insertPendingDecision({
    simulationId,
    stateId: membership.confederationId,
    post: 'foreign',
    optionKey,
    kind: 'confederation_rights_demand',
    payload: {
      memberId: decision.stateId,
      rightsWindow: decision.payload?.rightsWindow,
      memberName,
      confederationName,
      contributionPercent,
      rules,
      currentContributionPercent: membership.contributionPercent
    },
    summary: `${memberName} trazi od ${confederationName}: ${describeRightsDemand(request)}.`,
    createdTurn: turnNumber,
    expiresTurn: resolvePendingExpiry(turnNumber)
  });
  return `Predlog poslat konfederaciji ${confederationName}.`;
}

export { executeConfederationRightsPropose };
