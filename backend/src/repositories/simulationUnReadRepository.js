import { listStatesBlockedFromUn } from './un/unTerritorialStandingRepository.js';
import { buildUnComplianceBoard } from './simulationUnComplianceRepository.js';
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
import { readPeacekeepingSnapshot } from './un/unPeacekeepingRepository.js';

function mapMemberState(memberRow) {
  return {
    stateId: Number(memberRow.state_id),
    stateName: memberRow.state_name,
    isConfederation: Number(memberRow.is_confederation ?? 0) === 1,
    budget: Number(memberRow.state_budget ?? 0),
    territories: Number(memberRow.state_territories ?? 0),
    joinedYear: memberRow.joined_year === null ? null : Number(memberRow.joined_year),
    joinedMonth: memberRow.joined_month === null ? null : Number(memberRow.joined_month)
  };
}

async function getSimulationUnSnapshot(simulationId) {
  const organizationRow = await getUnOrganizationInSimulation(simulationId);
  const unStateId = Number(organizationRow.un_state_id);
  const standardStateRows = await listStandardStateRows(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const blocked = await listStatesBlockedFromUn(simulationId);
  const memberStateIds = new Set(memberRows.map((row) => Number(row.state_id)));
  const complianceBoard = await buildUnComplianceBoard(simulationId, memberRows);
  const totalViolationCount = complianceBoard.reduce((total, row) => total + row.violationCount, 0);

  return {
    armyStateId: unStateId,
    treasuryBudget: await readUnTreasuryBudget(simulationId, unStateId),
    nextResolutionNumber: Number(organizationRow.next_resolution_number ?? 1000),
    majorityThreshold: resolveMajorityThreshold(memberRows.length),
    totalViolationCount,
    memberStates: memberRows.map(mapMemberState),
    nonMemberStates: standardStateRows
      .filter((row) => !memberStateIds.has(Number(row.id)) && !blocked.has(Number(row.id)))
      .map((row) => ({
        stateId: Number(row.id),
        stateName: row.name,
        isConfederation: Number(row.is_confederation ?? 0) === 1
      })),
    membershipRequests: await readUnMembershipRequests(simulationId, memberStateIds),
    membershipEvents: await readUnMembershipEvents(simulationId),
    resolutions: await readUnResolutions(simulationId, memberStateIds),
    complianceBoard,
    recentBudgetTransfers: await readUnBudgetTransfers(simulationId),
    mandateWarOptions: await listUnMandateWarOptions(simulationId, complianceBoard),
    imfLoans: await readUnImfLoans(simulationId),
    recentImfInstallments: await readUnImfInstallments(simulationId),
    peacekeeping: await readPeacekeepingSnapshot(simulationId)
  };
}

export { getSimulationUnSnapshot };
