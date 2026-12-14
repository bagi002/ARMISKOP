import { openPlayerRightsProposal } from '../services/confederation/rightsProposePulse.js';
import {
  admitConfederationMemberRecord,
  getConfederationMembershipAdminRecord,
  updateConfederationContributionsRecord
} from '../services/confederation/confederationMembershipAdminService.js';
import { WarError } from '../services/warErrors.js';
import { getConfederationRulesRecord, updateConfederationRulesRecord } from '../services/confederation/confederationRulesService.js';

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

export {
  getConfederationMembership,
  getConfederationRules,
  postAdmitConfederationMember,
  postConfederationRightsProposal,
  putConfederationContributions,
  putConfederationRules
};
