import {
  ENGINEER_SKILLS,
  ENGINEER_SKILL_KEYS,
  projectEngineerFinalLevel,
  resolveFactorySkillLevel,
  resolveForemanXpFactor,
  resolveSkillEffect
} from '../../../../shared/education/index.js';
import { PERKS } from '../../../../shared/government/index.js';
import { presentEngineer } from '../../models/simulationEngineerModel.js';
import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { findSimulationTurnNumber, listSimulationCities, listSimulationFactories } from '../../repositories/simulationCityRepository.js';
import { withConfederationFilterStates } from '../../repositories/simulationConfederationFilterRepository.js';
import { listEducationTurns, listStateLabels } from '../../repositories/simulationEducationStatsRepository.js';
import { findSimulationEngineer, listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { listDiplomats } from '../../repositories/embassy/embassyRepository.js';
import { listNationalities } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { notFoundError } from '../warErrors.js';
import { loadComputingFactors } from '../developmentCompany/computingFactors.js';
import { loadDevelopmentWorkplaces } from '../developmentCompany/engineerWorkplaces.js';
import { explainEngineerJob } from './engineerJobExplanation.js';
import { resolveWorkOutput } from './engineerWorkOutput.js';
import { listSimulationScienceCenters } from '../../repositories/science/scienceCenterRepository.js';

const FLOW_WINDOW_TURNS = 4;

async function loadEngineerContext(simulationId) {
  const cities = new Map((await listSimulationCities(simulationId)).map((city) => [city.id, city]));
  const factories = (await listSimulationFactories(simulationId)).map((factory) => ({
    ...factory,
    cityName: cities.get(factory.cityId)?.name ?? null
  }));
  const states = await listStateLabels(simulationId);
  const posts = await listSimulationGovernmentPosts(simulationId);
  return {
    turnNumber: await findSimulationTurnNumber(simulationId),
    factoryById: new Map(factories.map((factory) => [factory.id, factory])),
    workplaceByKey: await loadDevelopmentWorkplaces(simulationId, cities),
    computingFactors: await loadComputingFactors(simulationId),
    centerById: new Map((await listSimulationScienceCenters(simulationId)).map((center) => [center.id, center])),
    stateById: new Map(states.map((state) => [state.id, state])),
    postByEngineerId: new Map(posts.map((post) => [post.engineer.id, post.post])),
    governmentStateByEngineerId: new Map(posts.map((post) => [post.engineer.id, post.stateId])),
    diplomatByEngineerId: new Map((await listDiplomats(simulationId)).map((entry) => [entry.engineer.id, entry])),
    nationalityById: new Map((await listNationalities(simulationId)).map((entry) => [entry.id, entry])),
    confederationOf: await loadConfederationOfMembers(simulationId),
    states
  };
}

function summarizeEngineers(engineers) {
  const employed = engineers.filter((engineer) => engineer.status === 'employed').length;
  const government = engineers.filter((engineer) => engineer.status === 'government').length;
  return {
    total: engineers.length,
    employed,
    government,
    unemployed: engineers.filter((engineer) => engineer.status === 'unemployed').length,
    emigrants: engineers.filter((engineer) => engineer.isEmigrant).length,
    averageLevel: engineers.length > 0 ? engineers.reduce((sum, engineer) => sum + engineer.level, 0) / engineers.length : 0,
    bySkill: Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, engineers.filter((engineer) => engineer.skill === key).length]))
  };
}

function summarizeFlows(rows) {
  return rows.reduce((sum, row) => ({
    graduates: sum.graduates + row.graduates,
    retirements: sum.retirements + row.retirements,
    migrations: sum.migrations + row.emigrants
  }), { graduates: 0, retirements: 0, migrations: 0 });
}

// Lista svih zivih inzenjera (javna i u multiplayeru) sa zbirom i tokovima poslednje godine.
async function getSimulationEngineersRecord(simulationIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const context = await loadEngineerContext(simulation.id);
  const engineers = (await listSimulationEngineers(simulation.id)).map((engineer) => presentEngineer(engineer, context));
  const stateIds = new Set(engineers.flatMap((engineer) => [engineer.workStateId, engineer.homeStateId]));
  return {
    simulation,
    turnNumber: context.turnNumber,
    skills: ENGINEER_SKILLS,
    perks: PERKS.map((perk) => ({ key: perk.key, label: perk.label, ministry: perk.ministry })),
    states: await withConfederationFilterStates(simulation.id, context.states.filter((state) => stateIds.has(state.id))),
    summary: summarizeEngineers(engineers),
    flows: summarizeFlows(await listEducationTurns(simulation.id, context.turnNumber - FLOW_WINDOW_TURNS + 1)),
    engineers
  };
}

// Doprinos inzenjera fabrici: razlika efekta njegove vestine sa njim i bez njega.
function resolveContribution(engineer, factory) {
  if (!factory) return null;
  const sum = factory.engineerEffects?.levelSums?.[engineer.skill] ?? 0;
  return resolveSkillEffect(engineer.skill, sum) - resolveSkillEffect(engineer.skill, sum - resolveFactorySkillLevel(engineer));
}

async function listFactoryColleagues(simulationId, factoryId) {
  return (await listSimulationEngineers(simulationId)).filter((engineer) => engineer.factoryId === factoryId);
}

async function getSimulationEngineerRecord(simulationIdValue, engineerIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const engineer = await findSimulationEngineer(simulation.id, parsePositiveInteger(engineerIdValue, 'ID inženjera'));
  if (!engineer) throw notFoundError('Inženjer nije pronađen u ovoj simulaciji.', 'engineer_not_found');
  const context = await loadEngineerContext(simulation.id);
  const presented = presentEngineer(engineer, context);
  const factory = context.factoryById.get(engineer.factoryId) ?? null;
  return {
    simulation,
    engineer: {
      ...presented,
      contribution: resolveContribution(engineer, factory),
      workOutput: resolveWorkOutput(presented, context),
      jobExplanation: await explainEngineerJob(simulation.id, engineer, context),
      projectedFinalLevel: projectEngineerFinalLevel(
        engineer.xp, presented.remainingTurns, presented.factoryLevel ?? presented.centerLevel,
        factory ? resolveForemanXpFactor(engineer, await listFactoryColleagues(simulation.id, factory.id)) : 1
      )
    }
  };
}

export { getSimulationEngineerRecord, getSimulationEngineersRecord, loadEngineerContext };
