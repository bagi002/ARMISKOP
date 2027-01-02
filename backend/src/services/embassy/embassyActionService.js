import { STATE_EXPENSE } from '../../../../shared/economy/index.js';
import { appendCareerEntry } from '../../../../shared/education/index.js';
import { resolveEmbassyCapacity, resolveEmbassyUpgradeCost } from '../../../../shared/diplomacy/index.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { releaseDiplomat } from '../../repositories/embassy/embassyLifecycleRepository.js';
import { findEmbassy, insertDiplomat, listDiplomats, saveEmbassyInvestment } from '../../repositories/embassy/embassyRepository.js';
import { debitStateBudget, findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { findSimulationEngineer, updateEngineerState } from '../../repositories/simulationEngineerRepository.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { budgetShortageMessage } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { loadEmbassyPair } from './embassyContext.js';
import { getEmbassyRecord } from './embassyReadService.js';

async function act(simulationIdValue, stateIdValue, hostIdValue, action) {
  const { id } = await loadEconomySimulation(simulationIdValue);
  await runExclusive(() => withTransaction(async () => {
    const pair = await loadEmbassyPair(id, stateIdValue, hostIdValue);
    await action({ id, ...pair, turn: await findSimulationTurnNumber(id) });
  }));
  return getEmbassyRecord(id, stateIdValue, hostIdValue);
}

// expectedLevel sprjecava da dvostruki klik plati dva nivoa.
async function investEmbassy(simulationId, stateId, hostId, payload) {
  return act(simulationId, stateId, hostId, async ({ id, sender, host, blocker, blockerCode, turn }) => {
    if (blocker) throw conflictError(blocker, blockerCode ?? 'embassy_blocked');
    const level = (await findEmbassy(id, sender.id, host.id))?.level ?? 0;
    if (Number(payload?.expectedLevel) !== level) {
      throw conflictError('Nivo ambasade se promijenio; osvježi stranicu.', 'embassy_level_changed');
    }
    const cost = resolveEmbassyUpgradeCost(level);
    if (cost === null) throw conflictError('Ambasada je na najvećem nivou.', 'embassy_max_level');
    const category = STATE_EXPENSE.EMBASSY_INVESTMENT;
    if (!(await debitStateBudget(sender.id, cost, category))) {
      throw conflictError(`Nema dovoljno sredstava za ambasadu. ${budgetShortageMessage(category)}`, 'insufficient_budget');
    }
    await saveEmbassyInvestment(id, { stateId: sender.id, hostStateId: host.id, cost, turn });
    await applyDiplomacyEvent(id, {
      turn, stateAId: sender.id, stateBId: host.id, kind: level === 0 ? 'embassy_built' : 'embassy_upgraded',
      note: `Ambasada nivoa ${level + 1}`
    });
  });
}

async function sendDiplomat(simulationId, stateId, hostId, payload) {
  return act(simulationId, stateId, hostId, async ({ id, sender, host, blocker, blockerCode, turn }) => {
    if (blocker) throw conflictError(blocker, blockerCode ?? 'embassy_blocked');
    const engineerId = parsePositiveInteger(payload?.engineerId, 'ID inženjera');
    const embassy = await findEmbassy(id, sender.id, host.id);
    if (!embassy) throw conflictError('Prvo izgradi ambasadu.', 'embassy_missing');
    const engineer = await findSimulationEngineer(id, engineerId);
    if (!engineer) throw notFoundError('Inženjer nije pronađen u ovoj simulaciji.', 'engineer_not_found');
    if (!(await loadGovernmentWorkStateIds(id, sender.id)).has(engineer.workStateId)) {
      throw conflictError('Diplomata mora biti inženjer koji radi za tvoju državu.', 'engineer_not_in_state');
    }
    if ((await listSimulationGovernmentPosts(id)).some((entry) => entry.engineer.id === engineerId)) {
      throw conflictError('Inženjer je u vladi i ne može u ambasadu dok vrši funkciju.', 'engineer_in_government');
    }
    const diplomats = await listDiplomats(id);
    if (diplomats.some((entry) => entry.engineer.id === engineerId)) {
      throw conflictError('Inženjer je već u ambasadi.', 'engineer_already_diplomat');
    }
    if (diplomats.filter((entry) => entry.embassyId === embassy.id).length >= resolveEmbassyCapacity(embassy.level)) {
      throw conflictError('Ambasada je puna; uloži u veći nivo.', 'embassy_full');
    }
    await insertDiplomat(id, { engineerId, embassyId: embassy.id, turn });
    await updateEngineerState({
      ...engineer,
      factoryId: null,
      workplaceType: null,
      workplaceId: null,
      jobNote: null,
      joinedFactoryTurn: null,
      unemployedSince: null,
      career: appendCareerEntry(engineer.career, { turn, type: 'diplomat', text: `Diplomata: ${sender.name} u državi ${host.name}` })
    });
    await applyDiplomacyEvent(id, {
      turn, stateAId: sender.id, stateBId: host.id, kind: 'diplomat_sent', note: `${engineer.firstName} ${engineer.lastName}`
    });
  });
}

async function recallDiplomat(simulationId, stateId, hostId, payload) {
  return act(simulationId, stateId, hostId, async ({ id, sender, host, turn }) => {
    const engineerId = parsePositiveInteger(payload?.engineerId, 'ID inženjera');
    const diplomat = (await listDiplomats(id))
      .find((entry) => entry.engineer.id === engineerId && entry.stateId === sender.id && entry.hostStateId === host.id);
    if (!diplomat) throw conflictError('Ovaj inženjer nije u tvojoj ambasadi ovdje.', 'diplomat_not_found');
    await releaseDiplomat(id, diplomat, turn, 'opozvan');
  });
}

export { investEmbassy, recallDiplomat, sendDiplomat };
