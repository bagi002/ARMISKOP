import { applyStateNameScheduleTurn } from '../stateNames/stateNameScheduleService.js';
import { all } from '../../config/database.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import {
  findConfederationMembership,
  insertConfederationMember,
  updateConfederationContribution
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import {
  listConfederationMemberRows,
  listEligibleAdmitStates
} from '../../repositories/confederation/confederationMemberAdminRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { normalizeContributionPercent, parsePositiveInteger } from '../simulationStatePayload.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { getStateFinanceRecord } from '../stateFinance/stateFinanceService.js';
import { uprisingAccessionBlock } from '../../repositories/confederation/uprisingConfederationRepository.js';

async function updateConfederationContributionsRecord(simulationIdValue, stateIdValue, payload) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (!state.isConfederation) {
    throw new Error('Doprinosi se mogu mijenjati samo na konfederaciji.');
  }

  const entries = Array.isArray(payload?.contributions) ? payload.contributions : null;
  if (!entries || entries.length === 0) {
    throw new Error('Proslijedi listu doprinosa članica.');
  }

  const normalized = entries.map((entry, index) => ({
    memberStateId: parsePositiveInteger(entry.memberStateId ?? entry.stateId, `ID članice #${index + 1}`),
    contributionPercent: normalizeContributionPercent(
      entry.contributionPercent,
      `Procenat doprinosa #${index + 1}`
    )
  }));

  const { applyContributionStanceDrift } = await import('./memberStanceService.js');
  const { applyVoluntaryConcession } = await import('./concessionGainService.js');

  // runExclusive je reentrantan pod multiplayerGate ALS scope-om; u GM-u sam uzima katanac.
  await runExclusive(() => withTransaction(async () => {
    const members = await listConfederationMemberRows(simulation.id, state.id);
    const byId = new Map(members.map((member) => [member.stateId, member]));
    for (const entry of normalized) {
      const current = byId.get(entry.memberStateId);
      if (!current) {
        throw new Error(`Država #${entry.memberStateId} nije članica ove konfederacije.`);
      }
      const before = await findMemberRules(simulation.id, entry.memberStateId);
      await updateConfederationContribution(simulation.id, entry.memberStateId, entry.contributionPercent);
      await applyContributionStanceDrift(
        simulation.id,
        entry.memberStateId,
        current.contributionPercent,
        entry.contributionPercent
      );
      await applyVoluntaryConcession(simulation.id, state.id, entry.memberStateId, before);
    }
  }));

  return getStateFinanceRecord(simulation.id, state.id);
}

async function admitConfederationMemberRecord(simulationIdValue, stateIdValue, payload) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (!state.isConfederation) {
    throw new Error('Članicu može primiti samo konfederacija.');
  }

  const memberStateId = parsePositiveInteger(payload?.memberStateId, 'ID države članice');
  const contributionPercent = normalizeContributionPercent(
    payload?.contributionPercent ?? 0,
    'Procenat doprinosa'
  );

  await runExclusive(() => withTransaction(async () => {
    const [memberRow] = await all(
      `SELECT id, name, is_confederation, COALESCE(is_un_entity, 0) AS is_un_entity
       FROM simulation_states WHERE simulation_id = ? AND id = ?;`,
      [simulation.id, memberStateId]
    );
    if (!memberRow) throw new Error('Izabrana država ne postoji u ovoj simulaciji.');
    if (Number(memberRow.is_confederation) === 1) {
      throw new Error(`Država "${memberRow.name}" je konfederacija i ne može biti članica.`);
    }
    if (Number(memberRow.is_un_entity) === 1) {
      throw new Error('UN entitet ne može biti članica konfederacije.');
    }
    const block = await uprisingAccessionBlock(simulation.id, state.id, memberStateId);
    if (block) throw new Error(block);
    const existing = await findConfederationMembership(simulation.id, memberStateId);
    if (existing) {
      throw new Error(`Država "${memberRow.name}" je već članica konfederacije "${existing.name}".`);
    }
    await insertConfederationMember(simulation.id, state.id, memberStateId, contributionPercent);
    await applyStateNameScheduleTurn(simulation.id, memberStateId);
  }));

  return {
    members: await listConfederationMemberRows(simulation.id, state.id),
    eligible: await listEligibleAdmitStates(simulation.id, state.id)
  };
}

async function getConfederationMembershipAdminRecord(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (!state.isConfederation) {
    throw new Error('Samo konfederacija ima članice.');
  }
  return {
    members: await listConfederationMemberRows(simulation.id, state.id),
    eligible: await listEligibleAdmitStates(simulation.id, state.id)
  };
}

export {
  admitConfederationMemberRecord,
  getConfederationMembershipAdminRecord,
  updateConfederationContributionsRecord
};
