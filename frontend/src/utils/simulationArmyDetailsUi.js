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

function resolveFirstMarketWeapon(simulation) {
  return simulation?.marketWeapons?.[0] ?? null;
}

function createArmyWeaponStackDraft(simulation, defaultGroupId = null) {
  const firstWeapon = resolveFirstMarketWeapon(simulation);

  return {
    marketWeaponId: firstWeapon ? String(firstWeapon.id) : '',
    groupId: defaultGroupId,
    quantity: 1,
    modernizationLevel: 0
  };
}

function resolveMarketWeaponById(simulation, marketWeaponId) {
  const numericId = Number(marketWeaponId);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    return null;
  }

  return simulation?.marketWeapons?.find((weapon) => Number(weapon.id) === numericId) ?? null;
}

function validateArmyWeaponStackDraft(draft, simulation) {
  if (!draft.groupId) {
    return 'Izaberite grupu za rasporedjivanje naoruzanja.';
  }

  const quantity = Number(draft.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 'Kolicina mora biti pozitivan ceo broj.';
  }

  const selectedWeapon = resolveMarketWeaponById(simulation, draft.marketWeaponId);

  if (!selectedWeapon) {
    return 'Izaberite naoruzanje sa vojnog marketa.';
  }

  return '';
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
  resolveMarketWeaponById,
  validateArmyGroupDraft,
  validateArmyWeaponArmyTransferDraft,
  validateArmyWeaponStackDraft,
  validateModernizeDraft,
  validateRetireDraft,
  validateTransferDraft
};
