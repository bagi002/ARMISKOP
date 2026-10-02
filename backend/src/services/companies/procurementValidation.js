import { validationError } from '../warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from '../simulationWarValidation.js';

// Validacija zahteva nabavke (REQ-SW-161..164).
const SCHEDULE_KINDS = new Set(['standard', 'all_at_once']);
const MAX_QUANTITY = 5000;

function parseOptionalShare(value, label) {
  if (value === undefined || value === null || value === '') return undefined;
  const share = Number(value);
  if (!Number.isFinite(share) || share < 0 || share > 1) {
    throw validationError(`${label} mora biti izmedju 0 i 1.`, 'invalid_share');
  }
  return share;
}

function parseOptionalTurn(value) {
  if (value === undefined || value === null || value === '') return undefined;
  return parsePositiveInteger(value, 'Trazeni rok (potez)');
}

function parseDesired(source) {
  const desired = {};
  const advance = parseOptionalShare(source?.advanceShare, 'Avans');
  if (advance !== undefined) desired.advanceShare = advance;
  const discount = parseOptionalShare(source?.requestedDiscount, 'Trazeni popust');
  if (discount !== undefined) desired.requestedDiscount = Math.min(0.2, discount);
  if (source?.scheduleKind !== undefined && source?.scheduleKind !== null && source?.scheduleKind !== '') {
    if (!SCHEDULE_KINDS.has(source.scheduleKind)) throw validationError('Nepoznata dinamika isporuke.', 'invalid_schedule');
    desired.scheduleKind = source.scheduleKind;
  }
  const deadline = parseOptionalTurn(source?.deliveryByTurn);
  if (deadline !== undefined) desired.deliveryByTurn = deadline;
  return desired;
}

function parseQuantity(value) {
  const quantity = parsePositiveInteger(value, 'Kolicina');
  if (quantity > MAX_QUANTITY) throw validationError(`Kolicina moze biti najvise ${MAX_QUANTITY}.`, 'quantity_out_of_range');
  return quantity;
}

function parseHoldingDistribution(value) {
  if (value === undefined || value === null) return null;
  if (!Array.isArray(value)) throw validationError('Rucna raspodela mora biti lista.', 'invalid_distribution');
  return value.map((entry) => ({
    groupId: parsePositiveInteger(entry?.groupId, 'Jedinica raspodele'),
    quantity: Number.isInteger(Number(entry?.quantity)) && Number(entry.quantity) >= 0 ? Number(entry.quantity) : (() => {
      throw validationError('Kolicina u raspodeli mora biti nenegativan ceo broj.', 'invalid_distribution');
    })()
  }));
}

function parseOfferRequest(payload) {
  const body = ensureObjectPayload(payload);
  return {
    productId: parsePositiveInteger(body.productId, 'Proizvod'),
    quantity: parseQuantity(body.quantity),
    stateId: parsePositiveInteger(body.stateId, 'Drzava kupac'),
    armyId: parsePositiveInteger(body.armyId, 'Vojska'),
    groupId: body.groupId === undefined || body.groupId === null || body.groupId === '' ? null : parsePositiveInteger(body.groupId, 'Grupa'),
    holdingDistribution: parseHoldingDistribution(body.holdingDistribution),
    desired: parseDesired(body.desired ?? body)
  };
}

function parseRequiredShare(value, label, max = 1) {
  const share = parseOptionalShare(value, label);
  if (share === undefined) throw validationError(`${label} je obavezan.`, 'invalid_share');
  if (share > max) throw validationError(`${label} moze biti najvise ${Math.round(max * 100)}%.`, 'invalid_share');
  return share;
}

// Kontraponuda trazi korekciju tacno jednog parametra (REQ-SW-178).
const COUNTER_PARSERS = Object.freeze({
  quantity: (value) => parseQuantity(value),
  advanceShare: (value) => parseRequiredShare(value, 'Avans'),
  requestedDiscount: (value) => parseRequiredShare(value, 'Trazeni popust', 0.2),
  deliveryByTurn: (value) => parsePositiveInteger(value, 'Trazeni rok (potez)'),
  scheduleKind: (value) => {
    if (!SCHEDULE_KINDS.has(value)) throw validationError('Nepoznata dinamika isporuke.', 'invalid_schedule');
    return value;
  }
});

function parseCounterRequest(payload) {
  const body = ensureObjectPayload(payload);
  const parse = COUNTER_PARSERS[body.parameter];
  if (!parse) throw validationError('Kontraponuda mora navesti jedan parametar za korekciju.', 'invalid_counter_parameter');
  return { parameter: body.parameter, value: parse(body.value) };
}

function parseSignRequest(payload) {
  const body = ensureObjectPayload(payload);
  if (typeof body.variantId !== 'string' || body.variantId.length === 0) {
    throw validationError('Izaberi varijantu ugovora.', 'variant_required');
  }
  return { variantId: body.variantId, offerVersion: parsePositiveInteger(body.offerVersion, 'Verzija ponude') };
}

function parseAnnexRequest(payload) {
  const body = ensureObjectPayload(payload);
  const shift = Number(body.shiftTurns);
  if (!Number.isInteger(shift) || shift < 1 || shift > 4) {
    throw validationError('Aneks pomera preostale serije za 1 do 4 poteza.', 'invalid_annex');
  }
  return { shiftTurns: shift };
}

export { parseAnnexRequest, parseCounterRequest, parseOfferRequest, parseSignRequest };
