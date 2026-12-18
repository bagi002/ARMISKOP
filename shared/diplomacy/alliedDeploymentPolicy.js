// Jedinica poslata savezniku (REQ-SW-936..940): za sve se racuna kao jedinica primaoca, a naredjenja daje
// posiljalac. Posiljalac time ne postaje ucesnik rata.
const DEPLOYMENT_RETURN_REASONS = Object.freeze({
  manual: 'Vracena na zahtjev',
  alliance_ended: 'Savez je prestao',
  war: 'Rat izmedju posiljaoca i primaoca',
  recipient_gone: 'Primalac vise ne postoji',
  sender_gone: 'Posiljalac vise ne postoji',
  destroyed: 'Unistena u borbi'
});

// Drzava koja komanduje jedinicom mape: posiljalac poslate jedinice, inace njena drzava.
function resolveCommandStateId(unit) {
  return Number(unit?.deployment?.senderStateId ?? unit?.stateId);
}

// Razlog zbog kog jedinica ne moze savezniku ili null. unit: { type, isDefault, isActive, isDeployed, isGuerrilla, personnel, isEngaged }.
function resolveDeploymentUnitBlocker(unit) {
  if (unit.isDeployed) return 'Ova jedinica je vec poslata savezniku.';
  if (unit.type !== 'unit') return 'Savezniku se salje jedna jedinica, ne cijela formacija.';
  if (unit.isDefault) return 'Rezerva vojske se ne moze poslati savezniku.';
  if (!unit.isActive) return 'Savezniku ide samo aktivna jedinica, ne rezervni sastav ni jedinica u prelazu.';
  if (unit.isGuerrilla) return 'Gerilska jedinica se ne moze poslati savezniku.';
  if (!(Number(unit.personnel) > 0)) return 'Jedinica nema ljudi.';
  if (unit.isEngaged) return 'Jedinica je u bici; prvo je povuci.';
  return null;
}

// Razlog zbog kog drzava ne moze primiti jedinicu ili null. Drugi igrac nije primalac bez svog pristanka.
function resolveDeploymentRecipientBlocker({ isAllied, isAtWar, isAvailable, hasTerritory, isOtherPlayer }) {
  if (!isAvailable) return 'Ta drzava ne postoji.';
  if (!isAllied) return 'Jedinica se moze poslati samo drzavi sa kojom postoji aktivan savez.';
  if (isAtWar) return 'Posiljalac i primalac su u medjusobnom ratu.';
  if (!hasTerritory) return 'Saveznik nema teritoriju na koju bi jedinica stigla.';
  if (isOtherPlayer) return 'Saveznikom upravlja drugi igrac; jedinice se salju samo AI saveznicima i svojim drzavama.';
  return null;
}

// Razlog automatskog povratka ili null dok slanje i dalje vazi.
function resolveAutomaticReturnReason({ isSenderAvailable, isRecipientAvailable, isAtWar, isAllied }) {
  if (!isRecipientAvailable) return 'recipient_gone';
  if (!isSenderAvailable) return 'sender_gone';
  if (isAtWar) return 'war';
  if (!isAllied) return 'alliance_ended';
  return null;
}

export {
  DEPLOYMENT_RETURN_REASONS,
  resolveAutomaticReturnReason,
  resolveCommandStateId,
  resolveDeploymentRecipientBlocker,
  resolveDeploymentUnitBlocker
};
