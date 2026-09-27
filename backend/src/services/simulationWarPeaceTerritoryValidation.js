import {
  MAX_PEACE_TRANSFER_CELLS,
  PEACE_TERRITORIAL_PRINCIPLES,
  PEACE_ZONE_DECISIONS
} from '../../../shared/map/index.js';
import { validationError } from './warErrors.js';
import { parsePositiveInteger } from './simulationWarValidation.js';

const MAX_ZONE_DECISIONS = 200;
const MAX_ZONE_CELLS = 20000;

function normalizeZoneCells(value, index) {
  if (!Array.isArray(value) || value.length > MAX_ZONE_CELLS) {
    throw validationError(`Rucni izbor zone #${index + 1} moze imati najvise ${MAX_ZONE_CELLS} celija.`, 'invalid_zone_cells');
  }
  const cells = value.map(Number);
  if (cells.some((cell) => !Number.isInteger(cell) || cell < 0)) {
    throw validationError(`Celije zone #${index + 1} nisu ispravne.`, 'invalid_zone_cells');
  }
  return [...new Set(cells)];
}

function normalizeTerritorialPrinciple(value, scope) {
  if (scope === 'ceasefire') return null;
  const principle = value === undefined || value === null || value === '' ? 'exchange' : value;
  if (!PEACE_TERRITORIAL_PRINCIPLES.includes(principle)) {
    throw validationError('Teritorijalni princip sporazuma nije podrzan.', 'invalid_territorial_principle');
  }
  return principle;
}

function normalizeOccupationDecisions(value, scope) {
  if (scope === 'ceasefire' || value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_ZONE_DECISIONS) {
    throw validationError(`Sporazum moze imati najvise ${MAX_ZONE_DECISIONS} odluka o zonama.`, 'invalid_zone_decisions');
  }
  return value.map((entry, index) => {
    const holderStateId = parsePositiveInteger(entry?.holderStateId, `Drzalac zone #${index + 1}`);
    const officialStateId = parsePositiveInteger(entry?.officialStateId, `Zvanicna drzava zone #${index + 1}`);
    if (entry?.returnCells !== undefined && entry?.returnCells !== null) {
      return {
        holderStateId,
        officialStateId,
        returnCells: normalizeZoneCells(entry.returnCells, index),
        ...(entry.keepCells !== undefined && entry.keepCells !== null ? { keepCells: normalizeZoneCells(entry.keepCells, index) } : {})
      };
    }
    if (entry?.returnShare !== undefined && entry?.returnShare !== null) {
      const returnShare = Number(entry.returnShare);
      if (!Number.isFinite(returnShare) || returnShare < 0 || returnShare > 1) {
        throw validationError(`Udeo vracanja zone #${index + 1} mora biti izmedju 0 i 1.`, 'invalid_zone_return_share');
      }
      return { holderStateId, officialStateId, returnShare };
    }
    if (!PEACE_ZONE_DECISIONS.includes(entry?.decision)) {
      throw validationError(`Odluka za zonu #${index + 1} mora biti pripajanje ili vracanje.`, 'invalid_zone_decision');
    }
    return { holderStateId, officialStateId, returnShare: entry.decision === 'return' ? 1 : 0 };
  });
}

function normalizeOptionalMapCells(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_PEACE_TRANSFER_CELLS) {
    throw validationError(`Korekcija moze obuhvatiti najvise ${MAX_PEACE_TRANSFER_CELLS} celija.`, 'invalid_peace_map_cells');
  }
  const cells = value.map((cell) => Number(cell));
  if (cells.some((cell) => !Number.isInteger(cell) || cell < 0)) {
    throw validationError('Celije korekcije teritorije nisu ispravne.', 'invalid_peace_map_cells');
  }
  if (new Set(cells).size !== cells.length) {
    throw validationError('Ista celija je izabrana vise puta.', 'invalid_peace_map_cells');
  }
  return cells;
}

export { normalizeOccupationDecisions, normalizeOptionalMapCells, normalizeTerritorialPrinciple };
