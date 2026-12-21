import { validateUnitStaffing } from './armyUnitStaffingUi';

const armyCategoryLabels = [
  { key: 'smallArmsCount', value: 'small_arms', label: 'Puške', short: 'PUS' },
  { key: 'armoredVehicleCount', value: 'armored_vehicles', label: 'Oklopna vozila', short: 'OV' },
  { key: 'artilleryCount', value: 'artillery', label: 'Artiljerija', short: 'ART' },
  { key: 'tankCount', value: 'tanks', label: 'Tenkovi', short: 'TNK' },
  { key: 'pvoCount', value: 'pvo', label: 'PVO', short: 'PVO' },
  { key: 'helicopterCount', value: 'helicopters', label: 'Helikopteri', short: 'HEL' },
  { key: 'airplaneCount', value: 'aircraft', label: 'Avioni', short: 'AVI' }
];

// Naziv kategorije ide po ključu, ne po natpisu sa servera: razlika „Puske“/„Puške“ je davala 0 poena (REQ-SW-1334).
function resolveStackCategoryLabel(stack) {
  return armyCategoryLabels.find(({ value }) => value === stack?.category)?.label
    ?? stack?.categoryLabel ?? stack?.category ?? 'Nedefinisano';
}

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

  if (draft.type === 'unit' && draft.unitType && draft.personnel !== undefined && Number(draft.personnel) !== 0) {
    return validateUnitStaffing(draft);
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
    return 'Količina za prebacivanje mora biti pozitivan cio broj.';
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
    return 'Količina za povlačenje mora biti pozitivan cio broj.';
  }

  return '';
}

function validateModernizeDraft(draft) {
  const quantity = Number(draft.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 'Količina za modernizaciju mora biti pozitivan cio broj.';
  }

  if (!draft.name?.trim()) {
    return 'Novi naziv modernizovanog naoružanja je obavezan.';
  }

  return '';
}

export {
  armyCategoryLabels,
  armyGroupTypeOptions,
  createArmyWeaponStackDraft,
  createEmptyArmyGroupDraft,
  resolveStackCategoryLabel,
  validateArmyGroupDraft,
  validateArmyWeaponArmyTransferDraft,
  validateModernizeDraft,
  validateRetireDraft,
  validateTransferDraft
};
