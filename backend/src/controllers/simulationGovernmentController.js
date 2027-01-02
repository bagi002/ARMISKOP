import { getDemandRulesRecord, removeDemandRule, saveDemandRules, toggleDemandRule } from '../services/confederation/demandRuleService.js';
import { answerRightsDemands, getRightsDemandsRecord } from '../services/confederation/rightsDemandGroupService.js';
import { appointGovernmentMember, dismissGovernmentMember, reshuffleGovernment } from '../services/government/governmentActionService.js';
import { getStateGovernmentRecord } from '../services/government/governmentReadService.js';
import { getMandateRecord, saveMandateOptionRecord, saveMandateOptionsRecord, saveMandateSettingsRecord } from '../services/government/mandateService.js';
import { getMinistryDirectiveRecord, saveMinistryDirectiveRecord } from '../services/government/ministryDirectiveService.js';
import {
  answerPendingDecision,
  deferPendingDecisionRecord,
  getOpenPendingDecisionsForSimulation,
  getPendingDecisionsRecord
} from '../services/government/pendingDecisionService.js';
import {
  getGovernmentBudgetRecord, saveBudgetOverrideRecord, saveStrategyProfileRecord
} from '../services/premier/governmentBudgetService.js';
import { getAnnualReportRecord } from '../services/premier/investment/investmentReportService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler) {
  return async (request, response) => {
    try {
      response.json({ data: await handler(request) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

// Ko mijenja mandat (REQ-SW-375): u multiplayeru igrac vlasnik drzave, inace GM.
function resolveMandateActor(request) {
  const playerId = request.multiplayer?.playerId ?? null;
  return playerId ? { actor: 'player', playerId } : { actor: 'gm', playerId: null };
}

const getStateGovernment = respond((request) => getStateGovernmentRecord(
  request.params.simulationId,
  request.params.stateId,
  { player: request.multiplayer ? request.multiplayer.player : undefined }
));
const postGovernmentAppoint = respond((request) =>
  appointGovernmentMember(request.params.simulationId, request.params.stateId, request.body));
const postGovernmentReshuffle = respond((request) =>
  reshuffleGovernment(request.params.simulationId, request.params.stateId, request.body));
const postGovernmentDismiss = respond((request) =>
  dismissGovernmentMember(request.params.simulationId, request.params.stateId, request.body));

const getMinistryDirective = respond((request) =>
  getMinistryDirectiveRecord(request.params.simulationId, request.params.stateId, request.params.ministry));
const postMinistryDirective = respond((request) =>
  saveMinistryDirectiveRecord(request.params.simulationId, request.params.stateId, request.params.ministry, request.body, resolveMandateActor(request)));

const getMandate = respond((request) => getMandateRecord(request.params.simulationId, request.params.stateId, request.params.post));
const postMandateOption = respond((request) => saveMandateOptionRecord(
  request.params.simulationId, request.params.stateId, request.params.post, request.params.optionKey, request.body, resolveMandateActor(request)
));
const postMandateOptions = respond((request) => saveMandateOptionsRecord(
  request.params.simulationId, request.params.stateId, request.params.post, request.body, resolveMandateActor(request)
));
const postMandateSettings = respond((request) => saveMandateSettingsRecord(
  request.params.simulationId, request.params.stateId, request.params.post, request.body, resolveMandateActor(request)
));

const getPendingDecisions = respond((request) => getPendingDecisionsRecord(request.params.simulationId, request.params.stateId));
// U partiji sa igracima red sadrzi samo odluke drzava igraca; GM partija i GM sjediste vide sve (REQ-SW-575).
const getOpenPendingDecisions = respond((request) => getOpenPendingDecisionsForSimulation(
  request.params.simulationId,
  request.multiplayer ? { player: request.multiplayer.player } : {}
));
const answerDecision = (answer) => respond((request) =>
  answerPendingDecision(
    request.params.simulationId,
    request.params.stateId,
    request.params.decisionId,
    answer,
    request.body?.reason ?? null,
    {
      passageTurns: request.body?.passageTurns,
      splitPercent: request.body?.splitPercent,
      targetArmyId: request.body?.targetArmyId,
      // Predlog/kontra uslova KF (REQ-SW-614, REQ-SW-662): bez ovoga se slao originalni payload.
      contributionPercent: request.body?.contributionPercent,
      // Ishod koji veto na nezavisnost obara (REQ-SW-897): 'peaceful' ili 'war'.
      vetoOutcome: request.body?.vetoOutcome,
      rules: request.body?.rules
    }
  ));
const deferDecision = respond((request) =>
  deferPendingDecisionRecord(request.params.simulationId, request.params.stateId, request.params.decisionId));

const getRightsDemands = respond((request) => getRightsDemandsRecord(request.params.simulationId, request.params.stateId));
const postRightsDemandAnswers = respond((request) =>
  answerRightsDemands(request.params.simulationId, request.params.stateId, request.body));

const getDemandRules = respond((request) => getDemandRulesRecord(request.params.simulationId, request.params.stateId));
const postDemandRules = respond((request) => saveDemandRules(request.params.simulationId, request.params.stateId, request.body));
const postDemandRuleActive = respond((request) =>
  toggleDemandRule(request.params.simulationId, request.params.stateId, request.params.ruleId, request.body?.isActive));
const postDemandRuleRemove = respond((request) => removeDemandRule(request.params.simulationId, request.params.stateId, request.params.ruleId));

const getAnnualReport = respond((request) => getAnnualReportRecord(request.params.simulationId, request.params.stateId));
const getGovernmentBudget = respond((request) => getGovernmentBudgetRecord(request.params.simulationId, request.params.stateId));
const postStrategyProfile = respond((request) =>
  saveStrategyProfileRecord(request.params.simulationId, request.params.stateId, request.body));
const postBudgetOverride = respond((request) =>
  saveBudgetOverrideRecord(request.params.simulationId, request.params.stateId, request.body));

export {
  answerDecision,
  deferDecision,
  getAnnualReport,
  getGovernmentBudget,
  getMandate,
  getMinistryDirective,
  getOpenPendingDecisions,
  getPendingDecisions,
  getDemandRules,
  getRightsDemands,
  getStateGovernment,
  postGovernmentAppoint,
  postBudgetOverride,
  postDemandRuleActive,
  postDemandRuleRemove,
  postDemandRules,
  postGovernmentDismiss,
  postGovernmentReshuffle,
  postMandateOption,
  postMandateOptions,
  postMandateSettings,
  postMinistryDirective,
  postRightsDemandAnswers,
  postStrategyProfile
};
