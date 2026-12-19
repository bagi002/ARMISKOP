import {
  FORMATION_TRANSITION_TURNS,
  FORMATION_UPKEEP_DIVISOR
} from '../../../shared/weapons/armyReadinessPolicy.js';

const ENTER_LABEL = 'Prebaci u rezervni sastav';
const ACTIVATE_LABEL = 'Aktiviraj jedinicu';

function isFormationOwner(group) {
  return group?.zone === 'formation' && Number(group.zoneOwnerGroupId) === Number(group.id);
}

function resolveFormationBadge(group) {
  if (group?.zone !== 'formation') return null;
  if (group.zonePhase === 'entering') {
    return { label: `Ulazi u rezervni sastav - potez ${group.zoneReadyTurn}`, tone: 'is-transit' };
  }
  if (group.zonePhase === 'leaving') {
    return { label: `Aktivira se - potez ${group.zoneReadyTurn}`, tone: 'is-transit' };
  }
  return { label: 'Rezervni sastav', tone: 'is-formation' };
}

// Dugme na cvoru: { action, label, disabledReason, title } ili null za celu vojsku.
function resolveFormationAction(group) {
  if (!group || group.isArmyRoot) return null;
  const enterTitle = `Ulazak traje ${FORMATION_TRANSITION_TURNS} poteza; održavanje ${FORMATION_UPKEEP_DIVISOR}x manje, starenje 10% brze, bez bitaka.`;
  if (group.zone === 'reserve') {
    return { action: 'reserve', label: ENTER_LABEL, disabledReason: 'Rezerva i njeno podstablo ne mogu biti rezervni sastav.' };
  }
  if (group.zone === 'formation' && !isFormationOwner(group)) {
    return { action: 'reserve', label: ENTER_LABEL, disabledReason: 'Nadređena grupa je već u rezervnom sastavu.' };
  }
  if (isFormationOwner(group)) {
    const disabledReason = group.zonePhase ? `Prelaz rezervnog sastava traje do poteza ${group.zoneReadyTurn}.` : '';
    return {
      action: 'activate',
      label: ACTIVATE_LABEL,
      disabledReason,
      title: `Aktivacija traje ${FORMATION_TRANSITION_TURNS} poteza; do tada jedinica ne ide u bitke.`
    };
  }
  return { action: 'reserve', label: ENTER_LABEL, disabledReason: '', title: enterTitle };
}

function resolveFormationConfirmMessage(group, action, groupName) {
  if (action === 'activate') {
    return `Aktivirati "${groupName}"? Aktivacija traje ${FORMATION_TRANSITION_TURNS} poteza i za to vrijeme jedinica ne može u bitke.`;
  }
  const scope = group.type === 'holding' ? 'Holding sa cijelim podstablom' : 'Jedinica';
  return `${scope} "${groupName}" ulazi u rezervni sastav za ${FORMATION_TRANSITION_TURNS} poteza. `
    + 'Jedinica van grada kreće ka najbližem gradu svoje države i tamo ostaje (naređenje se ne može mijenjati). '
    + 'Tokom prelaza i u rezervnom sastavu ne ide u bitke, a naoružanje se ne premješta dok prelaz traje. Nastaviti?';
}

export { resolveFormationAction, resolveFormationBadge, resolveFormationConfirmMessage };
