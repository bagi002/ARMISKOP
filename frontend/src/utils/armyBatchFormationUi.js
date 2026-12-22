import { FORMATION_TRANSITION_TURNS } from '../../../shared/weapons/armyReadinessPolicy.js';

// Rezervni sastav za više jedinica odjednom (REQ-SW-1361): koliko ih može preći i šta to znači.
function resolveBatchFormationActions(units) {
  const settled = units.filter((unit) => !unit.zonePhase);
  return {
    reserve: settled.filter((unit) => unit.zone === 'active').length,
    activate: settled.filter((unit) => unit.zone === 'formation').length
  };
}

function resolveBatchFormationMessage(action, count) {
  return action === 'activate'
    ? `Aktivirati jedinice: ${count}? Aktivacija traje ${FORMATION_TRANSITION_TURNS} poteza i za to vrijeme ne mogu u bitke.`
    : `U rezervni sastav ulazi jedinica: ${count}, za ${FORMATION_TRANSITION_TURNS} poteza. Jedinice van grada kreću ka najbližem gradu svoje države i tamo ostaju. `
      + 'Tokom prelaza i u rezervnom sastavu ne idu u bitke. Nastaviti?';
}

export { resolveBatchFormationActions, resolveBatchFormationMessage };
