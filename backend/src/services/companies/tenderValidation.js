import { WEAPON_CATEGORY_LIMITS, resolveAbsoluteMaximum } from '../../../../shared/weapons/weaponLimits.js';
import { COMPANY_CATEGORIES } from '../../companies/companyConstants.js';
import { formatStat } from '../../companies/specialModelPolicy.js';
import { validationError } from '../warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from '../simulationWarValidation.js';

// Validacija tendera (REQ-SW-287, REQ-SW-1483): kategorija, kolicina, vojska i opcioni kriterijumi.
function isEmpty(value) {
  return value === undefined || value === null || value === '';
}

function parseOptionalMinimum(value, label, category, key) {
  if (isEmpty(value)) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw validationError(`${label} mora biti nenegativan broj.`, 'invalid_criteria');
  // Uslov iznad apsolutnog maksimuma ne moze ispuniti nijedna firma, pa se tender ni ne raspisuje (REQ-SW-1483).
  const maximum = resolveAbsoluteMaximum(category)[key];
  if (number > maximum + 1e-9) {
    throw validationError(`${label}: ${WEAPON_CATEGORY_LIMITS[category].label.toLowerCase()} mogu imati najviše ${formatStat(Math.floor(maximum * 100 + 1e-6) / 100)}.`, 'criteria_above_maximum');
  }
  return number;
}

function parseTenderRequest(payload, currentTurn) {
  const body = ensureObjectPayload(payload);
  if (!COMPANY_CATEGORIES.includes(body.category)) throw validationError('Nepoznata kategorija naoružanja za tender.', 'invalid_category');
  const quantity = parsePositiveInteger(body.quantity, 'Količina');
  // Rok se zadaje kao broj poteza od sada (deadlineInTurns) ili kao apsolutni potez (deadlineTurn).
  const deadlineTurn = !isEmpty(body.deadlineInTurns)
    ? currentTurn + parsePositiveInteger(body.deadlineInTurns, 'Rok isporuke (broj poteza)')
    : isEmpty(body.deadlineTurn) ? null : parsePositiveInteger(body.deadlineTurn, 'Rok isporuke (potez)');
  if (deadlineTurn !== null && deadlineTurn <= currentTurn) throw validationError('Rok isporuke mora biti poslije tekućeg poteza.', 'invalid_deadline');
  return {
    stateId: parsePositiveInteger(body.stateId, 'Država'),
    armyId: parsePositiveInteger(body.armyId, 'Vojska'),
    category: body.category,
    quantity,
    deadlineTurn,
    minAttack: parseOptionalMinimum(body.minAttack, 'Minimalni napad', body.category, 'attack'),
    minDefense: parseOptionalMinimum(body.minDefense, 'Minimalna odbrana', body.category, 'defense'),
    minHealth: parseOptionalMinimum(body.minHealth, 'Minimalno zdravlje', body.category, 'health'),
    minPoints: parseOptionalMinimum(body.minPoints, 'Minimalni poeni po jedinici', body.category, 'points')
  };
}

function parseAwardRequest(payload) {
  const body = ensureObjectPayload(payload);
  return { bidId: parsePositiveInteger(body.bidId, 'Ponuda') };
}

export { parseAwardRequest, parseTenderRequest };
