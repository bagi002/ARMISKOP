import { findDirectiveOption, normalizeMinistryDirective } from '../../../shared/government/index.js';
import { listEnabledMandates, loadMandateOptionState, saveMandateOptionRow } from './government/mandateRepository.js';
import { insertMandateReport, listMandateReports, loadMinistryFactoryInvestments } from './government/mandateReportRepository.js';

// Mandat ministarstva (REQ-SW-312..314) kao opcija mandata v2 (REQ-SW-373): directive = parametri + prekidac opcije.
function optionKeyOf(ministry) {
  return findDirectiveOption(ministry).key;
}

function toDirective(ministry, state) {
  return normalizeMinistryDirective(ministry, { ...state.params, enabled: state.enabled });
}

async function findMinistryDirective(stateId, ministry) {
  return toDirective(ministry, await loadMandateOptionState(stateId, optionKeyOf(ministry)));
}

async function saveMinistryDirective({ simulationId, stateId, ministry, directive, turnNumber }) {
  const { enabled, ...params } = normalizeMinistryDirective(ministry, directive);
  await saveMandateOptionRow({ simulationId, stateId, post: ministry, optionKey: optionKeyOf(ministry), enabled, params, turnNumber });
}

async function listSimulationMinistryDirectives(simulationId, ministry) {
  const rows = await listEnabledMandates(simulationId, optionKeyOf(ministry));
  return rows.map((row) => ({ stateId: row.stateId, directive: toDirective(ministry, row) }));
}

async function insertMinistryReport({ simulationId, stateId, ministry, turnNumber, ministerId, plan }) {
  await insertMandateReport({ simulationId, stateId, post: ministry, optionKey: optionKeyOf(ministry), turnNumber, holderId: ministerId, plan });
}

async function listMinistryReports(stateId, ministry, limit = 6) {
  return listMandateReports(stateId, optionKeyOf(ministry), limit);
}

export {
  findMinistryDirective,
  insertMinistryReport,
  listMinistryReports,
  listSimulationMinistryDirectives,
  loadMinistryFactoryInvestments,
  saveMinistryDirective
};
