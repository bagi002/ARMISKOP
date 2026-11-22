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
    fallbackMessage: 'Ime grada nije promenjeno.'
  });
}

async function setSimulationCityAsCapital(simulationId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/capital`, {
    method: 'POST',
    fallbackMessage: 'Glavni grad nije promenjen.'
  });
}

async function changeStateCapital(simulationId, stateId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/capital`, {
    method: 'POST',
    body: { cityId: Number(cityId) },
    fallbackMessage: 'Glavni grad nije promenjen.'
  });
}

async function investInCityInfrastructure(simulationId, cityId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/infrastructure`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u infrastrukturu nije uspelo.'
  });
}

async function investInCityBirthShare(simulationId, cityId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/birth-share`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u udio rodjenih nije uspjelo.'
  });
}

async function buildCityFactory(simulationId, cityId, name, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/factories`, {
    method: 'POST',
    body: { name, payer: payerField(payer) },
    fallbackMessage: 'Fabrika nije izgradjena.'
  });
}

async function investInCityFactory(simulationId, cityId, factoryId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/factories/${factoryId}/invest`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u fabriku nije uspelo.'
  });
}

async function renameCityFactory(simulationId, cityId, factoryId, name) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/factories/${factoryId}`, {
    method: 'PATCH',
    body: { name },
    fallbackMessage: 'Ime fabrike nije promenjeno.'
  });
}

async function fetchSimulationFactories(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/factories`, {
    fallbackMessage: 'Fabrike simulacije trenutno nisu dostupne.'
  });
}

async function fetchSimulationStateEconomy(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/economy`, {
    fallbackMessage: 'Drzava trenutno nije dostupna.'
  });
}

async function investInStateInfrastructure(simulationId, stateId, points) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/infrastructure`, {
    method: 'POST',
    body: { points },
    fallbackMessage: 'Ulaganje u infrastrukturu gradova nije uspelo.'
  });
}

async function investInStateFactories(simulationId, stateId, points) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/factories/invest`, {
    method: 'POST',
    body: { points },
    fallbackMessage: 'Ulaganje u fabrike drzave nije uspelo.'
  });
}

export {
  buildCityFactory,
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
