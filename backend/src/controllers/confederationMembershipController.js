import { openPlayerRightsProposal } from '../services/confederation/rightsProposePulse.js';
import {
  admitConfederationMemberRecord,
  getConfederationMembershipAdminRecord,
  updateConfederationContributionsRecord
} from '../services/confederation/confederationMembershipAdminService.js';
import { WarError } from '../services/warErrors.js';
import { getConfederationRulesRecord, updateConfederationRulesRecord } from '../services/confederation/confederationRulesService.js';
import { getConfederationBudgetRequestsRecord, getMemberBudgetRecommendationRecord } from '../services/confederation/budgetRequestRecordService.js';
import { sendManualBudgetRequestRecord } from '../services/confederation/budgetRequestManualService.js';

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

const getConfederationMembership = respond((request) =>
  getConfederationMembershipAdminRecord(request.params.simulationId, request.params.stateId));

const putConfederationContributions = respond((request) =>
  updateConfederationContributionsRecord(request.params.simulationId, request.params.stateId, request.body));

const postAdmitConfederationMember = respond((request) =>
  admitConfederationMemberRecord(request.params.simulationId, request.params.stateId, request.body));

const postConfederationRightsProposal = respond((request) =>
  openPlayerRightsProposal(request.params.simulationId, request.params.stateId));

// Pravila republika (REQ-SW-611).
const getConfederationRules = respond((request) => getConfederationRulesRecord(request.params.simulationId, request.params.stateId));
const putConfederationRules = respond((request) =>
  updateConfederationRulesRecord(request.params.simulationId, request.params.stateId, request.body));

// Budzetske preporuke KF republikama: pregled, rucno slanje i preporuka republici (REQ-SW-874, REQ-SW-878, REQ-SW-880).
const getConfederationBudgetRequests = respond((request) =>
  getConfederationBudgetRequestsRecord(request.params.simulationId, request.params.stateId));
const getMemberBudgetRecommendation = respond((request) =>
  getMemberBudgetRecommendationRecord(request.params.simulationId, request.params.stateId));
const postConfederationBudgetRequest = respond((request) =>
  sendManualBudgetRequestRecord(request.params.simulationId, request.params.stateId, request.body));

export {
  getConfederationBudgetRequests,
  getMemberBudgetRecommendation,
  getConfederationMembership,
  getConfederationRules,
  postAdmitConfederationMember,
  postConfederationBudgetRequest,
  postConfederationRightsProposal,
  putConfederationContributions,
  putConfederationRules
};
