import { UNIVERSITY_GENERAL_PROFILE, defaultSkillWeights, pickDefaultUniversityName } from '../../../../shared/education/index.js';
import { STATE_EXPENSE, pickDefaultFactoryName } from '../../../../shared/economy/index.js';
import {
  debitStateBudget,
  insertFactory,
  listSimulationFactoryNames,
  updateCityInfrastructure,
  updateFactoryXp
} from '../../repositories/simulationCityRepository.js';
import { recordFactoryInvestment } from '../../repositories/simulationFactoryInvestmentRepository.js';
import { insertUniversity, updateUniversityXp } from '../../repositories/simulationUniversityRepository.js';

// Izvrsenje akcija iz plana ministra istim putem placanja kao rucno ulaganje (REQ-SW-312..314).
// create(simulationId, stateId, input, turnNumber) vraca { expense, run(action) -> bool }.
function industryExecutor(simulationId, stateId, input, turnNumber) {
  const xpById = new Map(input.cities.flatMap((city) => city.factories.map((factory) => [factory.id, factory.xp])));
  const cityById = new Map(input.cities.map((city) => [city.id, city]));
  return {
    expense: STATE_EXPENSE.FACTORY_INVESTMENT,
    async run(action) {
      if (action.type === 'build') {
        const city = cityById.get(action.cityId);
        const name = pickDefaultFactoryName(city.name, city.factories.length, await listSimulationFactoryNames(simulationId));
        action.factoryId = await insertFactory(simulationId, city.id, { name, turnNumber });
        action.factoryName = name;
        return;
      }
      const before = xpById.get(action.factoryId) ?? 0;
      const after = before + action.xp;
      xpById.set(action.factoryId, after);
      await updateFactoryXp(action.factoryId, after);
      await recordFactoryInvestment(action.factoryId, action.cost, before, after);
    }
  };
}

function infrastructureExecutor(_simulationId, _stateId, input) {
  const levelById = new Map(input.cities.map((city) => [city.id, city.infrastructure]));
  return {
    expense: STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT,
    async run(action) {
      const after = (levelById.get(action.cityId) ?? 0) + action.points;
      levelById.set(action.cityId, after);
      await updateCityInfrastructure(action.cityId, after);
    }
  };
}

function educationExecutor(simulationId, stateId, input, turnNumber) {
  const xpById = new Map(input.cities.flatMap((city) => city.universities.map((university) => [university.id, university.xp])));
  const cityById = new Map(input.cities.map((city) => [city.id, city]));
  return {
    expense: STATE_EXPENSE.UNIVERSITY_INVESTMENT,
    async run(action) {
      if (action.type === 'build') {
        const city = cityById.get(action.cityId);
        const name = pickDefaultUniversityName(city.name, city.universities.length);
        action.universityId = await insertUniversity(simulationId, city.id, {
          name, skillWeights: defaultSkillWeights(UNIVERSITY_GENERAL_PROFILE), turnNumber, builderStateId: stateId
        });
        action.universityName = name;
        return;
      }
      const after = (xpById.get(action.universityId) ?? 0) + action.xp;
      xpById.set(action.universityId, after);
      await updateUniversityXp(action.universityId, after);
    }
  };
}

const MINISTER_EXECUTORS = Object.freeze({
  industry: industryExecutor,
  infrastructure: infrastructureExecutor,
  education: educationExecutor
});

// Placa i izvrsava akcije redom; kada kasa ne moze da plati, ostatak se preskace.
async function executeMinistryPlan(ministry, simulationId, stateId, input, plan, turnNumber) {
  const executor = MINISTER_EXECUTORS[ministry](simulationId, stateId, input, turnNumber);
  const executed = [];
  for (const action of plan.actions) {
    if (!(await debitStateBudget(stateId, action.cost, executor.expense))) {
      plan.skipped.push({ goal: action.goal, goalLabel: action.goalLabel, text: 'Ulaganje prekinuto: kasa ministarstva je ispraznjena.' });
      break;
    }
    await executor.run(action);
    executed.push(action);
  }
  return { ...plan, actions: executed, spent: executed.reduce((sum, action) => sum + action.cost, 0) };
}

export { executeMinistryPlan };
