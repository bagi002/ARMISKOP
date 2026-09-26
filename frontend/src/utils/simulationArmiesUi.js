import { isNameTaken } from './economyEngine.js';

const initialArmiesSortConfig = {
  key: 'points',
  direction: 'desc'
};

function resolveArmiesSortableValue(army, key) {
  if (key === 'stateName') {
    return army.stateName ?? '';
  }

  return army[key];
}

function createEmptyArmyDraft() {
  return {
    name: '',
    stateId: ''
  };
}

function validateArmyDraft(draft, existingArmies = []) {
  if (!draft.name?.trim()) {
    return 'Naziv vojske je obavezan.';
  }

  if (isNameTaken(draft.name, existingArmies.map((army) => army.name))) {
    return `Vojska sa nazivom "${draft.name.trim()}" vec postoji u simulaciji.`;
  }

  const normalizedStateId = Number(draft.stateId);

  if (!Number.isInteger(normalizedStateId) || normalizedStateId <= 0) {
    return 'Potrebno je izabrati drzavu kojoj vojska pripada.';
  }

  return '';
}

export { createEmptyArmyDraft, initialArmiesSortConfig, resolveArmiesSortableValue, validateArmyDraft };
