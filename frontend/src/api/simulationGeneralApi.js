import { requestWarApi } from './simulationWarsApiClient';

// General vojske (REQ-SW-400); opcije se cuvaju rutom mandata sa funkcijom general:<armyId>.
const generalPath = (simulationId, armyId) => `/simulations/${simulationId}/armies/${armyId}/general`;

async function fetchGeneral(simulationId, armyId) {
  return requestWarApi(generalPath(simulationId, armyId), { fallbackMessage: 'General vojske trenutno nije dostupan.' });
}

async function addGeneralGoal(simulationId, armyId, goal) {
  return requestWarApi(`${generalPath(simulationId, armyId)}/goals`, {
    method: 'POST',
    body: goal,
    fallbackMessage: 'Dodavanje cilja nije uspjelo.'
  });
}

async function updateGeneralGoal(simulationId, armyId, goalId, params) {
  return requestWarApi(`${generalPath(simulationId, armyId)}/goals/${goalId}`, {
    method: 'POST',
    body: { params },
    fallbackMessage: 'Izmjena cilja nije uspjela.'
  });
}

async function moveGeneralGoal(simulationId, armyId, goalId, direction) {
  return requestWarApi(`${generalPath(simulationId, armyId)}/goals/${goalId}/move`, {
    method: 'POST',
    body: { direction },
    fallbackMessage: 'Promjena prioriteta nije uspjela.'
  });
}

async function deleteGeneralGoal(simulationId, armyId, goalId) {
  return requestWarApi(`${generalPath(simulationId, armyId)}/goals/${goalId}`, {
    method: 'DELETE',
    fallbackMessage: 'Brisanje cilja nije uspjelo.'
  });
}

export { addGeneralGoal, deleteGeneralGoal, fetchGeneral, moveGeneralGoal, updateGeneralGoal };
