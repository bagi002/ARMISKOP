import { listStatesBlockedFromUn } from './un/unTerritorialStandingRepository.js';
import { loadUnComplianceContext } from './simulationUnComplianceRepository.js';
import { readUnMembershipEvents, readUnMembershipRequests } from './simulationUnMembershipReadRepository.js';
import { readUnResolutions } from './simulationUnResolutionReadRepository.js';
import {
  getUnOrganizationInSimulation,
  listActiveUnMembershipRows,
  listStandardStateRows,
  resolveMajorityThreshold
} from './simulationUnSharedRepository.js';
import { readUnBudgetTransfers, readUnImfInstallments, readUnImfLoans } from './simulationUnTreasuryReadRepository.js';
import { readUnTreasuryBudget } from './simulationUnTreasuryRepository.js';
import { listUnMandateWarOptions } from './simulationUnWarMandateRepository.js';
import { attachMemberImpacts } from './un/unResolutionImpact.js';
import { resolveStateUnDenial } from './confederation/confederationRulesGuard.js';
import { readPeacekeepingSnapshot } from './un/unPeacekeepingRepository.js';

function collectExpulsionResolutionNumbersByState(resolutions) {
  const byStateId = new Map();
  for (const resolution of resolutions) {
    if (resolution.status !== 'adopted' || resolution.resolutionKind === 'repeal' || resolution.isRevoked) continue;
    for (const targetStateId of resolution.targetStateIds ?? []) {
      const id = Number(targetStateId);
      if (!byStateId.has(id)) byStateId.set(id, []);
      byStateId.get(id).push(Number(resolution.resolutionNumber));
    }
  }
  return byStateId;
}

function mapMemberState(memberRow, expulsionNumbersByStateId) {
  const stateId = Number(memberRow.state_id);
  const expulsionResolutionNumbers = expulsionNumbersByStateId.get(stateId) ?? [];
  return {
    stateId,
    stateName: memberRow.state_name,
    isConfederation: Number(memberRow.is_confederation ?? 0) === 1,
    budget: Number(memberRow.state_budget ?? 0),
    territories: Number(memberRow.state_territories ?? 0),
    joinedYear: memberRow.joined_year === null ? null : Number(memberRow.joined_year),
    joinedMonth: memberRow.joined_month === null ? null : Number(memberRow.joined_month),
    canExpel: expulsionResolutionNumbers.length > 0,
    expulsionResolutionNumbers
  };
}

async function getSimulationUnSnapshot(simulationId) {
  const organizationRow = await getUnOrganizationInSimulation(simulationId);
  const unStateId = Number(organizationRow.un_state_id);
  const standardStateRows = await listStandardStateRows(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const blocked = await listStatesBlockedFromUn(simulationId);
  const memberStateIds = new Set(memberRows.map((row) => Number(row.state_id)));
  const resolutions = await readUnResolutions(simulationId, memberStateIds);
  const expulsionNumbersByStateId = collectExpulsionResolutionNumbersByState(resolutions);
  const compliance = await loadUnComplianceContext(simulationId, memberRows);
  const complianceBoard = compliance.board;
  const totalViolationCount = complianceBoard.reduce((total, row) => total + row.violationCount, 0);

  return {
    armyStateId: unStateId,
    treasuryBudget: await readUnTreasuryBudget(simulationId, unStateId),
    nextResolutionNumber: Number(organizationRow.next_resolution_number ?? 1000),
    majorityThreshold: resolveMajorityThreshold(memberRows.length),
    totalViolationCount,
    memberStates: memberRows.map((row) => mapMemberState(row, expulsionNumbersByStateId)),
    nonMemberStates: await Promise.all(standardStateRows
      .filter((row) => !memberStateIds.has(Number(row.id)) && !blocked.has(Number(row.id)))
      .map(async (row) => ({
        stateId: Number(row.id),
        stateName: row.name,
        isConfederation: Number(row.is_confederation ?? 0) === 1,
        // Republika kojoj konfederacija ne dozvoljava UN vidi razlog prije slanja zahtjeva (REQ-SW-611, REQ-SW-1412).
        admissionDenial: await resolveStateUnDenial(simulationId, Number(row.id))
      }))),
    membershipRequests: await readUnMembershipRequests(simulationId, memberStateIds),
    membershipEvents: await readUnMembershipEvents(simulationId),
    resolutions: attachMemberImpacts(resolutions, compliance),
    complianceBoard,
    recentBudgetTransfers: await readUnBudgetTransfers(simulationId),
    mandateWarOptions: await listUnMandateWarOptions(simulationId, complianceBoard),
    imfLoans: await readUnImfLoans(simulationId),
    recentImfInstallments: await readUnImfInstallments(simulationId),
    peacekeeping: await readPeacekeepingSnapshot(simulationId)
  };
}

export { getSimulationUnSnapshot };
