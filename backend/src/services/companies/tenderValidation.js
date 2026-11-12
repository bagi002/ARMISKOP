import { COMPANY_CATEGORIES } from '../../companies/companyConstants.js';
import { validationError } from '../warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from '../simulationWarValidation.js';

// Validacija tendera (REQ-SW-287): kategorija, kolicina, vojska i opcioni kriterijumi.
const MAX_TENDER_QUANTITY = 5000;

function isEmpty(value) {
  return value === undefined || value === null || value === '';
}

function parseOptionalMinimum(value, label) {
  if (isEmpty(value)) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw validationError(`${label} mora biti nenegativan broj.`, 'invalid_criteria');
  return number;
}

function parseTenderRequest(payload, currentTurn) {
  const body = ensureObjectPayload(payload);
  if (!COMPANY_CATEGORIES.includes(body.category)) throw validationError('Nepoznata kategorija naoruzanja za tender.', 'invalid_category');
  const quantity = parsePositiveInteger(body.quantity, 'Kolicina');
  if (quantity > MAX_TENDER_QUANTITY) throw validationError(`Kolicina moze biti najvise ${MAX_TENDER_QUANTITY}.`, 'quantity_out_of_range');
  // Rok se zadaje kao broj poteza od sada (deadlineInTurns) ili kao apsolutni potez (deadlineTurn).
  const deadlineTurn = !isEmpty(body.deadlineInTurns)
    ? currentTurn + parsePositiveInteger(body.deadlineInTurns, 'Rok isporuke (broj poteza)')
    : isEmpty(body.deadlineTurn) ? null : parsePositiveInteger(body.deadlineTurn, 'Rok isporuke (potez)');
  if (deadlineTurn !== null && deadlineTurn <= currentTurn) throw validationError('Rok isporuke mora biti posle tekuceg poteza.', 'invalid_deadline');
  return {
    stateId: parsePositiveInteger(body.stateId, 'Drzava'),
    armyId: parsePositiveInteger(body.armyId, 'Vojska'),
    category: body.category,
    quantity,
    deadlineTurn,
    minAttack: parseOptionalMinimum(body.minAttack, 'Minimalni napad'),
    minDefense: parseOptionalMinimum(body.minDefense, 'Minimalna odbrana'),
    minHealth: parseOptionalMinimum(body.minHealth, 'Minimalno zdravlje'),
    minPoints: parseOptionalMinimum(body.minPoints, 'Minimalni poeni po jedinici')
  };
}

function parseAwardRequest(payload) {
  const body = ensureObjectPayload(payload);
  return { bidId: parsePositiveInteger(body.bidId, 'Ponuda') };
}

export { parseAwardRequest, parseTenderRequest };
