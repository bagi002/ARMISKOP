import { Router } from 'express';
import {
  answerDecision,
  deferDecision,
  getAnnualReport,
  getDemandRules,
  getGovernmentBudget,
  getMandate,
  getMinistryDirective,
  getOpenPendingDecisions,
  getPendingDecisions,
  getRightsDemands,
  getStateGovernment,
  postBudgetOverride,
  postDemandRuleActive,
  postDemandRuleRemove,
  postDemandRules,
  postGovernmentAppoint,
  postGovernmentDismiss,
  postGovernmentReshuffle,
  postMandateOption,
  postMandateOptions,
  postMandateSettings,
  postMinistryDirective,
  postRightsDemandAnswers,
  postStrategyProfile
} from '../controllers/simulationGovernmentController.js';

// Vlada, mandati, odluke na cekanju i budzet vlade (REQ-SW-308, REQ-SW-312..314, REQ-SW-379, REQ-SW-412): montira se pod /simulations/:simulationId.
const governmentRoutes = Router({ mergeParams: true });
const base = '/states/:stateId/government';

governmentRoutes.get('/pending-decisions/open', getOpenPendingDecisions);
governmentRoutes.get(base, getStateGovernment);
governmentRoutes.post(`${base}/appoint`, postGovernmentAppoint);
governmentRoutes.post(`${base}/dismiss`, postGovernmentDismiss);
governmentRoutes.post(`${base}/reshuffle`, postGovernmentReshuffle);
governmentRoutes.get(`${base}/directives/:ministry`, getMinistryDirective);
governmentRoutes.post(`${base}/directives/:ministry`, postMinistryDirective);
governmentRoutes.get(`${base}/mandates/:post`, getMandate);
governmentRoutes.post(`${base}/mandates/:post/options/:optionKey`, postMandateOption);
governmentRoutes.post(`${base}/mandates/:post/options`, postMandateOptions);
governmentRoutes.post(`${base}/mandates/:post/settings`, postMandateSettings);
governmentRoutes.get(`${base}/pending-decisions`, getPendingDecisions);
governmentRoutes.post(`${base}/pending-decisions/:decisionId/confirm`, answerDecision('confirm'));
governmentRoutes.post(`${base}/pending-decisions/:decisionId/reject`, answerDecision('reject'));
governmentRoutes.post(`${base}/pending-decisions/:decisionId/war`, answerDecision('war'));
governmentRoutes.post(`${base}/pending-decisions/:decisionId/peaceful`, answerDecision('peaceful'));
governmentRoutes.post(`${base}/pending-decisions/:decisionId/veto`, answerDecision('veto'));
governmentRoutes.post(`${base}/pending-decisions/:decisionId/defer`, deferDecision);
// Zajednicki odgovor na zahtjeve republika (REQ-SW-1410).
governmentRoutes.get(`${base}/rights-demands`, getRightsDemands);
governmentRoutes.post(`${base}/rights-demands/answers`, postRightsDemandAnswers);
// Trajna pravila za zahtjeve republika (REQ-SW-1444).
governmentRoutes.get(`${base}/demand-rules`, getDemandRules);
governmentRoutes.post(`${base}/demand-rules`, postDemandRules);
governmentRoutes.post(`${base}/demand-rules/:ruleId/active`, postDemandRuleActive);
governmentRoutes.post(`${base}/demand-rules/:ruleId/remove`, postDemandRuleRemove);
governmentRoutes.get(`${base}/budget-cycle`, getGovernmentBudget);
// Godišnji izvještaj vlade o ulaganjima (REQ-SW-1668).
governmentRoutes.get(`${base}/annual-report`, getAnnualReport);
governmentRoutes.post(`${base}/strategy-profile`, postStrategyProfile);
governmentRoutes.post(`${base}/budget-override`, postBudgetOverride);

export default governmentRoutes;
