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

// Kolone liste vojski (REQ-SW-588) za DataTable: sve se sortiraju, brojevi desno.
const ARMY_TABLE_COLUMNS = Object.freeze([
  { key: 'name', label: 'Vojska', sortable: true },
  { key: 'stateName', label: 'Drzava', sortable: true, sortValue: (army) => resolveArmiesSortableValue(army, 'stateName') },
  { key: 'points', label: 'Poeni', sortable: true, align: 'right' },
  { key: 'activeSoldiers', label: 'Aktivni vojnici', sortable: true, align: 'right' },
  { key: 'formationSoldiers', label: 'Rez. sastav', sortable: true, align: 'right' },
  { key: 'armoredVehicleCount', label: 'Oklopna', sortable: true, align: 'right' },
  { key: 'artilleryCount', label: 'Artiljerija', sortable: true, align: 'right' },
  { key: 'tankCount', label: 'Tenkovi', sortable: true, align: 'right' },
  { key: 'pvoCount', label: 'PVO', sortable: true, align: 'right' },
  { key: 'helicopterCount', label: 'Helikopteri', sortable: true, align: 'right' },
  { key: 'airplaneCount', label: 'Avioni', sortable: true, align: 'right' }
]);

function summarizeArmies(armies) {
  const list = armies ?? [];
  const sum = (key) => list.reduce((total, army) => total + (Number(army[key]) || 0), 0);
  return { count: list.length, points: sum('points'), soldiers: sum('activeSoldiers'), reserve: sum('formationSoldiers') };
}

export { ARMY_TABLE_COLUMNS, createEmptyArmyDraft, initialArmiesSortConfig, resolveArmiesSortableValue, summarizeArmies, validateArmyDraft };
