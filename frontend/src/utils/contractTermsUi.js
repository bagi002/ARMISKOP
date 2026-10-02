import { formatTurn } from './procurementUi';

const DEADLINE_TURNS = 12;

// Rok kao izbor narednih poteza sa datumom (potez traje tri meseca); postojeca vrednost van liste ostaje izbor.
function resolveDeadlineOptions(timeline, selected) {
  const current = Number(timeline?.turn ?? 0);
  const turns = Array.from({ length: DEADLINE_TURNS }, (_, index) => current + index + 1);
  if (selected !== '' && selected !== undefined && selected !== null && !turns.includes(Number(selected))) turns.push(Number(selected));
  return turns.map((turn) => ({ value: turn, label: formatTurn(turn, timeline) }));
}

// Forma -> API polja; prazna polja se ne salju (kompanija bira sama).
function toDesiredTerms(terms) {
  const desired = {};
  if (terms.advancePercent !== '' && terms.advancePercent !== undefined) desired.advanceShare = Number(terms.advancePercent) / 100;
  if (terms.scheduleKind) desired.scheduleKind = terms.scheduleKind;
  if (terms.deliveryByTurn !== '' && terms.deliveryByTurn !== undefined) desired.deliveryByTurn = Number(terms.deliveryByTurn);
  if (terms.discountPercent !== '' && terms.discountPercent !== undefined) desired.requestedDiscount = Number(terms.discountPercent) / 100;
  return desired;
}

function fromDesiredTerms(desired = {}, quantity = '') {
  return {
    quantity,
    advancePercent: desired.advanceShare === undefined ? '' : Math.round(desired.advanceShare * 100),
    scheduleKind: desired.scheduleKind ?? '',
    deliveryByTurn: desired.deliveryByTurn ?? '',
    discountPercent: desired.requestedDiscount === undefined ? '' : Math.round(desired.requestedDiscount * 100)
  };
}

function createEmptyTerms(quantity = 1) {
  return fromDesiredTerms({}, quantity);
}

// Vojska iz forme -> API polje; jedinica se bira posle potpisa (REQ-SW-205).
function toTargetPayload(value) {
  return { armyId: value?.armyId ? Number(value.armyId) : null };
}

export { createEmptyTerms, fromDesiredTerms, resolveDeadlineOptions, toDesiredTerms, toTargetPayload };
