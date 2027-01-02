import { UNIVERSITY_GENERAL_PROFILE, defaultSkillWeights, pickDefaultUniversityName } from '../../../../shared/education/index.js';
import { STATE_EXPENSE, pickDefaultFactoryName, raiseBirthShare } from '../../../../shared/economy/index.js';
import {
  debitStateBudget,
  insertFactory,
  listSimulationFactoryNames,
  updateCityInfrastructure,
  updateFactoryXp
} from '../../repositories/simulationCityRepository.js';
import { recordFactoryInvestment } from '../../repositories/simulationFactoryInvestmentRepository.js';
import { loadCityBirthShares, saveBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { findTitularNationalityId } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { insertUniversity, updateUniversityXp } from '../../repositories/simulationUniversityRepository.js';
import { DEFAULT_TECHNOLOGY_BRANCH } from '../../../../shared/science/index.js';
import { insertScienceCenter, updateScienceCenterXp } from '../../repositories/science/scienceCenterRepository.js';

import { runDevelopmentAction } from '../developmentCompany/developmentMinisterActions.js';

// Izvrsenje akcija iz plana ministra istim putem placanja kao rucno ulaganje (REQ-SW-312..314).
// create(simulationId, stateId, input, turnNumber) vraca { expense, run(action) -> bool }.
function industryExecutor(simulationId, stateId, input, turnNumber) {
  const xpById = new Map(input.cities.flatMap((city) => city.factories.map((factory) => [factory.id, factory.xp])));
  const cityById = new Map(input.cities.map((city) => [city.id, city]));
  return {
    expense: STATE_EXPENSE.FACTORY_INVESTMENT,
    expenseOf: (action) => (action.type.endsWith('_development') ? STATE_EXPENSE.DEVELOPMENT_COMPANY_INVESTMENT : STATE_EXPENSE.FACTORY_INVESTMENT),
    async run(action) {
      if (action.type === 'build_development' || action.type === 'invest_development') {
        return runDevelopmentAction(simulationId, action, turnNumber);
      }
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

// Ulaganje u udio rodjenih svoje nacije (REQ-SW-934), isti upis kao rucno ulaganje (REQ-SW-642).
async function raiseCityBirthShare(simulationId, stateId, action) {
  const nationalityId = await findTitularNationalityId(simulationId, stateId);
  await saveBirthShares(simulationId, action.cityId, raiseBirthShare(await loadCityBirthShares(action.cityId), nationalityId, action.points));
}

function infrastructureExecutor(simulationId, stateId, input) {
  const levelById = new Map(input.cities.map((city) => [city.id, city.infrastructure]));
  return {
    expense: STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT,
    async run(action) {
      if (action.type === 'birth_share') return raiseCityBirthShare(simulationId, stateId, action);
      const after = (levelById.get(action.cityId) ?? 0) + action.points;
      levelById.set(action.cityId, after);
      return updateCityInfrastructure(action.cityId, after);
    }
  };
}

function educationExecutor(simulationId, stateId, input, turnNumber) {
  const xpById = new Map(input.cities.flatMap((city) => city.universities.map((university) => [university.id, university.xp])));
  const cityById = new Map(input.cities.map((city) => [city.id, city]));
  const centerXpById = new Map(input.cities.flatMap((city) => (city.centers ?? []).map((center) => [center.id, center.xp])));
  return {
    expense: STATE_EXPENSE.UNIVERSITY_INVESTMENT,
    expenseOf: (action) => (action.type.endsWith('_center') ? STATE_EXPENSE.SCIENCE_CENTER_INVESTMENT : STATE_EXPENSE.UNIVERSITY_INVESTMENT),
    async run(action) {
      if (action.type === 'build_center') {
        action.centerId = await insertScienceCenter(simulationId, action.cityId, {
          universityId: action.universityId, branch: DEFAULT_TECHNOLOGY_BRANCH, turnNumber, builderStateId: stateId
        });
        return;
      }
      if (action.type === 'invest_center') {
        const after = (centerXpById.get(action.centerId) ?? 0) + action.xp;
        centerXpById.set(action.centerId, after);
        await updateScienceCenterXp(action.centerId, after);
        return;
      }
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
    if (!(await debitStateBudget(stateId, action.cost, executor.expenseOf?.(action) ?? executor.expense))) {
      plan.skipped.push({ goal: action.goal, goalLabel: action.goalLabel, text: 'Ulaganje prekinuto: kasa ministarstva je ispraznjena.' });
      break;
    }
    await executor.run(action);
    executed.push(action);
  }
  return { ...plan, actions: executed, spent: executed.reduce((sum, action) => sum + action.cost, 0) };
}

export { executeMinistryPlan };
