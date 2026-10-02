const armyCategoryLabels = [
  { key: 'armoredVehicleCount', label: 'Oklopna vozila', short: 'OV' },
  { key: 'artilleryCount', label: 'Artiljerija', short: 'ART' },
  { key: 'tankCount', label: 'Tenkovi', short: 'TNK' },
  { key: 'pvoCount', label: 'PVO', short: 'PVO' },
  { key: 'helicopterCount', label: 'Helikopteri', short: 'HEL' },
  { key: 'airplaneCount', label: 'Avioni', short: 'AVI' }
];

const armyGroupTypeOptions = [
  { value: 'holding', label: 'Holding grupa' },
  { value: 'unit', label: 'Jedinica' }
];

function createEmptyArmyGroupDraft(defaultParentGroupId = null) {
  return {
    name: '',
    type: 'unit',
    parentGroupId: defaultParentGroupId
  };
}

function validateArmyGroupDraft(draft) {
  if (!draft.name?.trim()) {
    return 'Naziv grupe je obavezan.';
  }

  if (!armyGroupTypeOptions.some((option) => option.value === draft.type)) {
    return 'Tip grupe nije validan.';
  }

  return '';
}

// Nacrt zahteva za ponudu ugovora iz vojske (REQ-SW-161): proizvod se bira iz ponuda kompanija.
function createArmyWeaponStackDraft(defaultGroupId = null) {
  return { productId: '', groupId: defaultGroupId, quantity: 1 };
}

function validateTransferDraft(draft) {
  if (!draft.targetGroupId) {
    return 'Izaberite ciljnu grupu.';
  }

  const quantity = Number(draft.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 'Kolicina za prebacivanje mora biti pozitivan ceo broj.';
  }

  return '';
}

function validateArmyWeaponArmyTransferDraft(draft) {
  if (!draft.targetArmyId) {
    return 'Izaberite ciljnu vojsku.';
  }

  return validateTransferDraft(draft);
}

function validateRetireDraft(draft) {
  const quantity = Number(draft.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 'Kolicina za povlacenje mora biti pozitivan ceo broj.';
  }

  return '';
}

function validateModernizeDraft(draft) {
  const quantity = Number(draft.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 'Kolicina za modernizaciju mora biti pozitivan ceo broj.';
  }

  if (!draft.name?.trim()) {
    return 'Novi naziv modernizovanog naoruzanja je obavezan.';
  }

  return '';
}

export {
  armyCategoryLabels,
  armyGroupTypeOptions,
  createArmyWeaponStackDraft,
  createEmptyArmyGroupDraft,
  validateArmyGroupDraft,
  validateArmyWeaponArmyTransferDraft,
  validateModernizeDraft,
  validateRetireDraft,
  validateTransferDraft
};
