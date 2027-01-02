import { STATE_BUDGET } from '../../../../shared/economy/index.js';
import {
  relationKey,
  resolveDiplomatEffect,
  resolveDiplomatSkill,
  resolveEmbassyCapacity,
  resolveEmbassyMultiplier,
  resolveEmbassyUpgradeCost
} from '../../../../shared/diplomacy/index.js';
import { placeKeyOf } from '../../../../shared/education/index.js';
import { presentEngineerPerk } from '../../models/simulationEngineerModel.js';
import { loadConfederationOfMembers, loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { findEmbassy, listDiplomats, listEmbassies } from '../../repositories/embassy/embassyRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { resolveEmbassyBenefit } from './embassyBenefit.js';
import { loadEmbassyPair } from './embassyContext.js';
import { resolveConfederationEmbassyBlocker } from './embassyConfederationGuard.js';
import { loadRelationForecaster } from './relationForecastService.js';

function presentPerson(engineer) {
  return {
    engineerId: engineer.id,
    name: `${engineer.firstName} ${engineer.lastName}`,
    level: engineer.level,
    perkLabel: presentEngineerPerk(engineer).perkLabel,
    isEmployed: placeKeyOf(engineer) !== null
  };
}

// Panel "Ambasada" na stranici domacina, iz ugla jedne drzave igraca (REQ-SW-652, REQ-SW-653).
async function getEmbassyRecord(simulationIdValue, stateIdValue, hostIdValue) {
  const { id } = await loadEconomySimulation(simulationIdValue);
  const { sender, host, blocker } = await loadEmbassyPair(id, stateIdValue, hostIdValue);
  const embassy = await findEmbassy(id, sender.id, host.id);
  const level = embassy?.level ?? 0;
  const nextTurn = (await findSimulationTurnNumber(id)) + 1;
  const diplomats = await listDiplomats(id);
  const busy = new Set([
    ...diplomats.map((entry) => entry.engineer.id),
    ...(await listSimulationGovernmentPosts(id)).map((entry) => entry.engineer.id)
  ]);
  const scope = await loadGovernmentWorkStateIds(id, sender.id);
  const key = relationKey(sender.id, host.id);
  const relation = (await listRelationRows(id)).find((row) => relationKey(row.stateAId, row.stateBId) === key)?.value ?? 0;
  const forecast = await loadRelationForecaster(id);
  const available = (await listSimulationEngineers(id)).filter((engineer) => scope.has(engineer.workStateId) && !busy.has(engineer.id));
  const staff = diplomats.filter((entry) => entry.embassyId === embassy?.id);
  return {
    sender: { id: sender.id, name: sender.name },
    host: { id: host.id, name: host.name },
    blocker,
    level,
    invested: embassy?.invested ?? 0,
    capacity: resolveEmbassyCapacity(level),
    multiplier: resolveEmbassyMultiplier(level),
    upgradeCost: resolveEmbassyUpgradeCost(level),
    budget: (await loadPotBalances(sender.id))?.[STATE_BUDGET.FOREIGN] ?? 0,
    relation,
    forecast: forecast(sender.id, host.id, relation),
    benefit: blocker ? null : resolveEmbassyBenefit({
      level, currentTurn: nextTurn - 1, candidates: available, engineers: staff.map((entry) => entry.engineer)
    }),
    diplomats: staff.map((entry) => ({
      ...presentPerson(entry.engineer),
      effect: blocker ? 0 : resolveDiplomatEffect({ ...entry, nextTurn }),
      isBreakIn: entry.assignedTurn >= nextTurn - 1
    })),
    candidates: available
      .map((engineer) => ({ ...presentPerson(engineer), effect: resolveDiplomatSkill(engineer) * resolveEmbassyMultiplier(Math.max(1, level)) }))
      .sort((left, right) => right.effect - left.effect || Number(left.isEmployed) - Number(right.isEmployed) || left.engineerId - right.engineerId)
  };
}

// Kartica Odnosi: prognoza svakog odnosa i sopstvena ambasada u toj drzavi.
async function withRelationDetails(simulationId, stateId, relations) {
  const forecast = await loadRelationForecaster(simulationId);
  const own = new Map((await listEmbassies(simulationId)).filter((entry) => entry.stateId === stateId).map((entry) => [entry.hostStateId, entry]));
  const diplomats = await listDiplomats(simulationId);
  const confederationOf = await loadConfederationOfMembers(simulationId);
  return relations.map((relation) => {
    const embassy = own.get(relation.stateId);
    const embassyBlocker = resolveConfederationEmbassyBlocker(stateId, relation.stateId, confederationOf);
    return {
      ...relation,
      forecast: forecast(stateId, relation.stateId, relation.value),
      embassy: embassy ? { level: embassy.level, diplomats: diplomats.filter((entry) => entry.embassyId === embassy.id).length } : null,
      embassyBlocker
    };
  });
}

export { getEmbassyRecord, withRelationDetails };
