import {
  buildCityFactory,
  buildDevelopmentCompany,
  investInDevelopmentCompany,
  renameDevelopmentCompany,
  investInCityFactory,
  investInCityBirthShare,
  investInCityInfrastructure,
  renameCityFactory,
  renameSimulationCity,
  setSimulationCityAsCapital
} from '../api/simulationEconomyApi';
import { buildCityUniversity, investInUniversity, updateUniversity } from '../api/simulationEducationApi';
import { buildScienceCenter, investInScienceCenter, setScienceCenterBranch } from '../api/simulationScienceApi';
import { formatEur, formatXp } from '../utils/cityEconomyUi';
import { LATEST_DEVELOPMENT_ITEM, LATEST_ITEM } from './useCityPageSelection';

// Akcije stranice grada; nakon gradnje bira se novoizgradjeni objekat.
function useCityActions({ simulationId, cityId, record, runAction, selection, payer }) {
  const city = record?.city;
  const paidBy = payer === 'confederation' && record?.confederationPayer ? ` Platila je ${record.confederationPayer.name}.` : '';
  const factoryName = (factoryId) => city?.factories.find((factory) => factory.id === factoryId)?.name ?? 'Fabrika';

  const companyName = (companyId) => city?.developmentCompanies?.find((entry) => entry.id === companyId)?.name ?? 'Razvojna kompanija';

  return {
    renameCity: (name) => runAction('rename', () => renameSimulationCity(simulationId, cityId, name), `Grad je preimenovan u "${name}".`),
    setCapital: () => runAction(
      'capital',
      () => setSimulationCityAsCapital(simulationId, cityId),
      `${city.name} je novi glavni grad države ${city.stateName}.`
    ),
    investInfrastructure: (points, cost) => runAction(
      'infrastructure',
      () => investInCityInfrastructure(simulationId, cityId, points, payer),
      `Infrastruktura je povećana za ${points} poena (${formatEur(cost)}).${paidBy}`
    ),
    investBirthShare: (points, cost) => runAction(
      'birth-share',
      () => investInCityBirthShare(simulationId, cityId, points, payer),
      `Povećan je udio rođenih za do ${points} procentnih poena (${formatEur(cost)}).${paidBy}`
    ),
    buildFactory: async (name) => {
      const isBuilt = await runAction(
        'build',
        () => buildCityFactory(simulationId, cityId, name, payer),
        `Izgrađena je fabrika "${name}" (${formatEur(record.costs.factoryBuildCost)}).${paidBy}`
      );
      if (isBuilt) selection.selectFactory(LATEST_ITEM);
      return isBuilt;
    },
    investInFactory: (factoryId, points, cost) => runAction(
      `invest-${factoryId}`,
      () => investInCityFactory(simulationId, cityId, factoryId, points, payer),
      `${factoryName(factoryId)} je dobila ${formatXp(points)} (${formatEur(cost)}).${paidBy}`
    ),
    renameFactory: (factoryId, name) => runAction(
      `rename-factory-${factoryId}`,
      () => renameCityFactory(simulationId, cityId, factoryId, name),
      `Fabrika "${factoryName(factoryId)}" je preimenovana u "${name}".`
    ),
    buildDevelopmentCompany: async (typeKey, name, cost) => {
      const isBuilt = await runAction(
        'build-development',
        () => buildDevelopmentCompany(simulationId, cityId, typeKey, name, payer),
        `Otvorena je razvojna kompanija "${name}" (${formatEur(cost)}).${paidBy}`
      );
      if (isBuilt) selection.selectFactory(LATEST_DEVELOPMENT_ITEM);
      return isBuilt;
    },
    investInDevelopment: (companyId, points, cost) => runAction(
      `invest-development-${companyId}`,
      () => investInDevelopmentCompany(simulationId, cityId, companyId, points, payer),
      `${companyName(companyId)} je dobila ${formatXp(points)} (${formatEur(cost)}).${paidBy}`
    ),
    renameDevelopment: (companyId, name) => runAction(
      `rename-development-${companyId}`,
      () => renameDevelopmentCompany(simulationId, cityId, companyId, name),
      `Razvojna kompanija "${companyName(companyId)}" je preimenovana u "${name}".`
    ),
    buildUniversity: async (name, profile) => {
      const isBuilt = await runAction(
        'build-university',
        () => buildCityUniversity(simulationId, cityId, { name, profile }, payer),
        `Izgrađen je univerzitet "${name}" (${formatEur(record.universityCosts.buildCost)}).${paidBy}`
      );
      if (isBuilt) selection.selectUniversity(LATEST_ITEM);
      return isBuilt;
    },
    investInUniversity: (universityId, points, cost) => runAction(
      `invest-university-${universityId}`,
      () => investInUniversity(simulationId, cityId, universityId, points, payer),
      `Univerzitet je dobio ${formatXp(points)} (${formatEur(cost)}).${paidBy}`
    ),
    buildScienceCenter: (universityId) => runAction(
      'build-center',
      () => buildScienceCenter(simulationId, cityId, universityId, payer),
      `Izgrađen je naučni centar (${formatEur(record.science.costs.buildCost)}).${paidBy}`
    ),
    investInScienceCenter: (centerId, points, cost) => runAction(
      `invest-center-${centerId}`,
      () => investInScienceCenter(simulationId, cityId, centerId, points, payer),
      `Naučni centar je dobio ${formatXp(points)} (${formatEur(cost)}).${paidBy}`
    ),
    setScienceCenterBranch: (centerId, branch) => runAction(
      `branch-center-${centerId}`,
      () => setScienceCenterBranch(simulationId, cityId, centerId, branch, payer),
      'Grana istraživanja je promijenjena.'
    ),
    updateUniversity: (universityId, changes, message) => runAction(
      `update-university-${universityId}`,
      () => updateUniversity(simulationId, cityId, universityId, changes, payer),
      message
    )
  };
}

export default useCityActions;
