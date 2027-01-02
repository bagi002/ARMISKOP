import { requestWarApi } from './simulationWarsApiClient';
import { payerField } from './investmentPayer';

async function fetchSimulationEconomy(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/economy`, {
    fallbackMessage: 'Ekonomija simulacije trenutno nije dostupna.'
  });
}

async function fetchSimulationCity(simulationId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}`, {
    fallbackMessage: 'Grad trenutno nije dostupan.'
  });
}

async function renameSimulationCity(simulationId, cityId, name) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}`, {
    method: 'PATCH',
    body: { name },
    fallbackMessage: 'Ime grada nije promijenjeno.'
  });
}

async function setSimulationCityAsCapital(simulationId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/capital`, {
    method: 'POST',
    fallbackMessage: 'Glavni grad nije promijenjen.'
  });
}

async function changeStateCapital(simulationId, stateId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/capital`, {
    method: 'POST',
    body: { cityId: Number(cityId) },
    fallbackMessage: 'Glavni grad nije promijenjen.'
  });
}

async function investInCityInfrastructure(simulationId, cityId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/infrastructure`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u infrastrukturu nije uspjelo.'
  });
}

async function investInCityBirthShare(simulationId, cityId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/birth-share`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u udio rođenih nije uspjelo.'
  });
}

async function buildCityFactory(simulationId, cityId, name, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/factories`, {
    method: 'POST',
    body: { name, payer: payerField(payer) },
    fallbackMessage: 'Fabrika nije izgrađena.'
  });
}

async function investInCityFactory(simulationId, cityId, factoryId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/factories/${factoryId}/invest`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u fabriku nije uspjelo.'
  });
}

async function renameCityFactory(simulationId, cityId, factoryId, name) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/factories/${factoryId}`, {
    method: 'PATCH',
    body: { name },
    fallbackMessage: 'Ime fabrike nije promijenjeno.'
  });
}

async function buildDevelopmentCompany(simulationId, cityId, typeKey, name, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/development-companies`, {
    method: 'POST',
    body: { typeKey, name, payer: payerField(payer) },
    fallbackMessage: 'Razvojna kompanija nije otvorena.'
  });
}

async function investInDevelopmentCompany(simulationId, cityId, companyId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/development-companies/${companyId}/invest`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u razvojnu kompaniju nije uspjelo.'
  });
}

async function renameDevelopmentCompany(simulationId, cityId, companyId, name) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/development-companies/${companyId}`, {
    method: 'PATCH',
    body: { name },
    fallbackMessage: 'Ime razvojne kompanije nije promijenjeno.'
  });
}

async function fetchSimulationFactories(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/factories`, {
    fallbackMessage: 'Fabrike simulacije trenutno nisu dostupne.'
  });
}

async function fetchSimulationStateEconomy(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/economy`, {
    fallbackMessage: 'Država trenutno nije dostupna.'
  });
}

async function investInStateInfrastructure(simulationId, stateId, points) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/infrastructure`, {
    method: 'POST',
    body: { points },
    fallbackMessage: 'Ulaganje u infrastrukturu gradova nije uspjelo.'
  });
}

async function investInStateFactories(simulationId, stateId, points) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/factories/invest`, {
    method: 'POST',
    body: { points },
    fallbackMessage: 'Ulaganje u fabrike države nije uspjelo.'
  });
}

export {
  buildCityFactory,
  buildDevelopmentCompany,
  investInDevelopmentCompany,
  renameDevelopmentCompany,
  changeStateCapital,
  fetchSimulationCity,
  fetchSimulationEconomy,
  fetchSimulationFactories,
  fetchSimulationStateEconomy,
  investInCityFactory,
  investInCityBirthShare,
  investInCityInfrastructure,
  investInStateFactories,
  investInStateInfrastructure,
  renameCityFactory,
  renameSimulationCity,
  setSimulationCityAsCapital
};
