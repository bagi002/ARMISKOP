import { armyUrl, postArmyAction } from './armyApiRequest';

// Jedna radnja nad više izabranih jedinica i formacija (REQ-SW-1360); odgovor je vojska sa poljem `batch`.
async function postArmyGroupBatch(simulationId, armyId, payload) {
  return postArmyAction(armyUrl(simulationId, armyId, '/groups/batch'), 'Radnja nad izabranim jedinicama nije uspjela.', payload);
}

export { postArmyGroupBatch };
