import { Router } from 'express';
import {
  answerDecision,
  getGovernmentBudget,
  getMandate,
  getMinistryDirective,
  getPendingDecisions,
  getStateGovernment,
  postBudgetOverride,
  postGovernmentAppoint,
  postGovernmentDismiss,
  postMandateOption,
  postMandateSettings,
  postMinistryDirective,
  postStrategyProfile
} from '../controllers/simulationGovernmentController.js';

// Vlada, mandati, odluke na cekanju i budzet vlade (REQ-SW-308, REQ-SW-312..314, REQ-SW-379, REQ-SW-412): montira se pod /simulations/:simulationId.
const governmentRoutes = Router({ mergeParams: true });
const base = '/states/:stateId/government';

governmentRoutes.get(base, getStateGovernment);
governmentRoutes.post(`${base}/appoint`, postGovernmentAppoint);
governmentRoutes.post(`${base}/dismiss`, postGovernmentDismiss);
governmentRoutes.get(`${base}/directives/:ministry`, getMinistryDirective);
governmentRoutes.post(`${base}/directives/:ministry`, postMinistryDirective);
governmentRoutes.get(`${base}/mandates/:post`, getMandate);
governmentRoutes.post(`${base}/mandates/:post/options/:optionKey`, postMandateOption);
governmentRoutes.post(`${base}/mandates/:post/settings`, postMandateSettings);
governmentRoutes.get(`${base}/pending-decisions`, getPendingDecisions);
governmentRoutes.post(`${base}/pending-decisions/:decisionId/confirm`, answerDecision('confirm'));
governmentRoutes.post(`${base}/pending-decisions/:decisionId/reject`, answerDecision('reject'));
governmentRoutes.get(`${base}/budget-cycle`, getGovernmentBudget);
governmentRoutes.post(`${base}/strategy-profile`, postStrategyProfile);
governmentRoutes.post(`${base}/budget-override`, postBudgetOverride);

export default governmentRoutes;
