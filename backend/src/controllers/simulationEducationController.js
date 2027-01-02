import { buildCityUniversity, investCityUniversity, updateCityUniversity } from '../services/education/universityActionService.js';
import { getSimulationDevelopmentCompaniesRecord } from '../services/developmentCompany/developmentWorldService.js';
import { getSimulationEngineerRecord, getSimulationEngineersRecord } from '../services/education/engineerReadService.js';
import { getStateUniversityFocus, saveStateUniversityFocus } from '../services/education/universityFocusService.js';
import { getSimulationUniversitiesRecord } from '../services/education/universityWorldService.js';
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

const createCityUniversity = respond(({ simulationId, cityId }, body) => buildCityUniversity(simulationId, cityId, body), 201);
const investInUniversity = respond(
  ({ simulationId, cityId, universityId }, body) => investCityUniversity(simulationId, cityId, universityId, body)
);
const updateUniversity = respond(
  ({ simulationId, cityId, universityId }, body) => updateCityUniversity(simulationId, cityId, universityId, body)
);
const getEngineers = respond(({ simulationId }) => getSimulationEngineersRecord(simulationId));
const getEngineer = respond(({ simulationId, engineerId }) => getSimulationEngineerRecord(simulationId, engineerId));
const getUniversities = respond(({ simulationId }) => getSimulationUniversitiesRecord(simulationId));
const getDevelopmentCompanies = respond(({ simulationId }) => getSimulationDevelopmentCompaniesRecord(simulationId));
const getUniversityFocus = respond(({ simulationId, stateId }) => getStateUniversityFocus(simulationId, stateId));
const saveUniversityFocus = respond(({ simulationId, stateId }, body) => saveStateUniversityFocus(simulationId, stateId, body));

export { createCityUniversity, getDevelopmentCompanies, getEngineer, getEngineers, getUniversities, getUniversityFocus, investInUniversity, saveUniversityFocus, updateUniversity };
