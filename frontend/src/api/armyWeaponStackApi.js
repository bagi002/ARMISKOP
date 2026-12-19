import { API_BASE_URL, armyUrl, parseApiResponse, postArmyAction } from './armyApiRequest';

export async function transferSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  const holdingDistribution = Array.isArray(payload.holdingDistribution)
    ? payload.holdingDistribution.map((item) => ({
        groupId: Number(item.groupId),
        quantity: Number(item.quantity)
      }))
    : undefined;

  return postArmyAction(armyUrl(simulationId, armyId, `/weapon-stacks/${stackId}/transfer`), 'Došlo je do greške prilikom prebacivanja naoružanja.', {
    targetGroupId: Number(payload.targetGroupId),
    quantity: Number(payload.quantity),
    ...(holdingDistribution ? { holdingDistribution } : {})
  });
}

export async function modernizeSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  return postArmyAction(armyUrl(simulationId, armyId, `/weapon-stacks/${stackId}/modernize`), 'Došlo je do greške prilikom modernizacije naoružanja.', {
    quantity: Number(payload.quantity),
    name: payload.name?.trim()
  });
}

export async function fetchSimulationWeaponModernizationPresets(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/weapon-modernization-presets`);

  return parseApiResponse(response, 'Došlo je do greške prilikom učitavanja predloga modernizacije.');
}

export async function retireSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  return postArmyAction(armyUrl(simulationId, armyId, `/weapon-stacks/${stackId}/retire`), 'Došlo je do greške prilikom povlačenja naoružanja iz upotrebe.', {
    quantity: Number(payload.quantity)
  });
}
