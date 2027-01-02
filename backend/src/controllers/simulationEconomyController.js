import { getSimulationCityRecord, getSimulationEconomyRecord } from '../services/simulationEconomyService.js';
import {
  buildCityFactory,
  investCityFactory,
  investCityInfrastructure,
  renameCityFactory,
  renameSimulationCity,
  setSimulationCityAsCapital
} from '../services/simulationCityActionService.js';
import {
  buildDevelopmentCompany,
  investDevelopmentCompany,
  renameDevelopmentCompany
} from '../services/developmentCompany/developmentCompanyActionService.js';
import { investCityBirthShare } from '../services/nationality/birthShareActionService.js';
import { getSimulationFactoriesRecord } from '../services/simulationFactoryService.js';
import { getSimulationStateRecord } from '../services/simulationStateEconomyService.js';
import {
  changeStateCapital,
  investStateFactories,
  investStateInfrastructure
} from '../services/simulationStateActionService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler, successStatus = 200) {
  return async (request, response) => {
    try {
      response.status(successStatus).json({ data: await handler(request.params, request.body) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getSimulationEconomy = respond(({ simulationId }) => getSimulationEconomyRecord(simulationId));
const getSimulationFactories = respond(({ simulationId }) => getSimulationFactoriesRecord(simulationId));
const getSimulationCity = respond(({ simulationId, cityId }) => getSimulationCityRecord(simulationId, cityId));
const renameCity = respond(({ simulationId, cityId }, body) => renameSimulationCity(simulationId, cityId, body));
const setCityAsCapital = respond(({ simulationId, cityId }) => setSimulationCityAsCapital(simulationId, cityId));
const investInCityInfrastructure = respond(
  ({ simulationId, cityId }, body) => investCityInfrastructure(simulationId, cityId, body)
);
const investInCityBirthShare = respond(
  ({ simulationId, cityId }, body) => investCityBirthShare(simulationId, cityId, body)
);
const createCityFactory = respond(({ simulationId, cityId }, body) => buildCityFactory(simulationId, cityId, body), 201);
const investInFactory = respond(
  ({ simulationId, cityId, factoryId }, body) => investCityFactory(simulationId, cityId, factoryId, body)
);
const renameFactory = respond(
  ({ simulationId, cityId, factoryId }, body) => renameCityFactory(simulationId, cityId, factoryId, body)
);

const createDevelopmentCompany = respond(
  ({ simulationId, cityId }, body) => buildDevelopmentCompany(simulationId, cityId, body), 201
);
const investInDevelopmentCompany = respond(
  ({ simulationId, cityId, companyId }, body) => investDevelopmentCompany(simulationId, cityId, companyId, body)
);
const renameCityDevelopmentCompany = respond(
  ({ simulationId, cityId, companyId }, body) => renameDevelopmentCompany(simulationId, cityId, companyId, body)
);

const getSimulationStateEconomy = respond(({ simulationId, stateId }) => getSimulationStateRecord(simulationId, stateId));
const investInStateInfrastructure = respond(
  ({ simulationId, stateId }, body) => investStateInfrastructure(simulationId, stateId, body)
);
const setStateCapital = respond(({ simulationId, stateId }, body) => changeStateCapital(simulationId, stateId, body));
const investInStateFactories = respond(({ simulationId, stateId }, body) => investStateFactories(simulationId, stateId, body));

export {
  createCityFactory,
  createDevelopmentCompany,
  investInDevelopmentCompany,
  renameCityDevelopmentCompany,
  getSimulationCity,
  getSimulationEconomy,
  getSimulationFactories,
  getSimulationStateEconomy,
  investInCityBirthShare,
  investInCityInfrastructure,
  investInFactory,
  investInStateFactories,
  investInStateInfrastructure,
  renameCity,
  renameFactory,
  setCityAsCapital,
  setStateCapital
};
