import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber';
import { marketWeaponCategoryOptions } from './simulationMarketUi';
import { resolveSpendAmount } from './stateBudgetSpendUi.js';

// Oznake i formatiranje za market ugovora i AI kompanije (REQ-SW-160..164, REQ-SW-172).
const PHASE_LABELS = {
  trial: 'Probna serija', growth: 'Rast', maturity: 'Zrelost', decline: 'Opadanje', clearance: 'Rasprodaja', archived: 'Arhiva'
};
const POSITION_LABELS = { premium: 'Premium', standard: 'Standard', economy: 'Ekonomska' };
const VARIANT_LABELS = { base: 'Osnovna', economy: 'Ekonomska (E)', specialized: 'Specijalizovana (S)' };
const PRODUCTION_STATUS_LABELS = {
  trial: 'Probna serija', regular: 'Redovna', paused: 'Pauzirana', on_order: 'Samo po ugovoru', stopped: 'Obustavljena'
};
const NEGOTIATION_STATUS_LABELS = {
  offered: 'Ponuda otvorena', rejected: 'Odbijeno', signed: 'Potpisan ugovor', cancelled: 'Odustao kupac', expired: 'Isteklo'
};
const CONTRACT_STATUS_LABELS = {
  active: 'Aktivan', paused_payment: 'Zastoj uplate', paused_delivery: 'Zastoj isporuke', completed: 'Završen', cancelled: 'Otkazan'
};
const BATCH_STATUS_LABELS = { pending: 'U izradi', ready: 'Spremna', delivered: 'Predata', cancelled: 'Otkazana' };
const INSTALLMENT_STATUS_LABELS = { due: 'Dospijeva', paid: 'Plaćeno', cancelled: 'Otkazano' };
const SIGNAL_LABELS = { war: 'Ratni signal', budget: 'Budžetski signal', peace: 'Mirovni signal' };

function categoryLabel(category) {
  return marketWeaponCategoryOptions.find((option) => option.value === category)?.label ?? category;
}

function formatMoney(value) {
  return formatRoundedCurrency(value);
}

function formatInteger(value) {
  return formatRoundedNumber(value);
}

function formatPercent(value, digits = 1) {
  const number = Number(value);
  return Number.isFinite(number) ? `${(number * 100).toFixed(digits)}%` : '-';
}

function formatSignedPercent(value, digits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '-';
  return `${number > 0 ? '+' : ''}${(number * 100).toFixed(digits)}%`;
}

// Potez -> mesec/godina u odnosu na tekuci potez (jedan potez traje tri meseca, kao u obracunu poteza).
const MONTHS_PER_TURN = 3;
const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];

function turnToDate(turn, timeline) {
  if (!timeline) return null;
  const offset = Number(turn) - Number(timeline.turn);
  const monthIndex = Number(timeline.year) * 12 + (Number(timeline.month) - 1) + offset * MONTHS_PER_TURN;
  return { year: Math.floor(monthIndex / 12), month: (monthIndex % 12) + 1 };
}

function pluralTurns(count) {
  const lastTwo = count % 100;
  return count % 10 === 1 && lastTwo !== 11 ? 'potez' : 'poteza';
}

// Relativno od tekuceg poteza; apsolutni broj poteza se ne prikazuje.
function formatTurnDistance(turn, timeline) {
  if (!timeline) return '';
  const offset = Number(turn) - Number(timeline.turn);
  if (offset === 0) return 'ovaj potez';
  if (offset === -1) return 'prošli potez';
  const count = Math.abs(offset);
  return offset > 0 ? `za ${count} ${pluralTurns(count)}` : `prije ${count} ${pluralTurns(count)}`;
}

function formatTurnDate(turn, timeline) {
  if (turn === null || turn === undefined) return '—';
  const date = turnToDate(turn, timeline);
  if (!date) return '—';
  return `${String(date.month).padStart(2, '0')}/${date.year}`;
}

function formatTurnMonth(turn, timeline) {
  const date = turnToDate(turn, timeline);
  return date ? `${MONTHS[date.month - 1]} ${date.year}` : '';
}

// Prvo koliko je daleko, pa datum riječima: „za 2 poteza (april 1952)“ (REQ-SW-1386).
function formatTurn(turn, timeline) {
  if (turn === null || turn === undefined) return '-';
  const month = formatTurnMonth(turn, timeline);
  return month ? `${formatTurnDistance(turn, timeline)} (${month})` : '-';
}

// Vremenska linija iz objekta simulacije (za stranice koje ne ucitavaju market).
function timelineFromSimulation(simulation) {
  if (!simulation) return null;
  return { turn: Number(simulation.turnNumber ?? 0), year: Number(simulation.currentYear), month: Number(simulation.currentMonth ?? 1) };
}

function formatLeadTime(offer) {
  if (offer.freeStock > 0) return 'Odmah sa stanja';
  if (offer.leadTimeTurns === null || offer.leadTimeTurns === undefined) return 'Nema proizvodnje';
  return `${offer.leadTimeTurns} poteza`;
}

// Puške imaju napad, odbranu i poene ispod 1 (npr. 0,42 poena), pa se male vrijednosti ne zaokružuju na cijeli broj (REQ-SW-1326, REQ-SW-1328).
function formatWeaponStat(value) {
  const number = Number(value ?? 0);
  if (Math.abs(number) >= 10 || Number.isInteger(number)) return formatInteger(number);
  return number.toLocaleString('sr-RS', { maximumFractionDigits: 2 });
}

function formatStats(item) {
  return `${formatWeaponStat(item.attack)} / ${formatWeaponStat(item.defense)} / ${formatWeaponStat(item.health)}`;
}

function resolveBuyerBudget(simulation, stateId) {
  const state = simulation?.states?.find((entry) => Number(entry.id) === Number(stateId));
  return resolveSpendAmount(state?.budgetPots, 'weapons', state?.startingBudgetEur ?? state?.startingBudget ?? 0);
}

export {
  BATCH_STATUS_LABELS,
  CONTRACT_STATUS_LABELS,
  INSTALLMENT_STATUS_LABELS,
  NEGOTIATION_STATUS_LABELS,
  PHASE_LABELS,
  POSITION_LABELS,
  PRODUCTION_STATUS_LABELS,
  SIGNAL_LABELS,
  VARIANT_LABELS,
  categoryLabel,
  formatInteger,
  formatLeadTime,
  formatMoney,
  formatPercent,
  formatSignedPercent,
  formatStats,
  formatWeaponStat,
  formatTurn,
  formatTurnDate,
  formatTurnDistance,
  formatTurnMonth,
  resolveBuyerBudget,
  timelineFromSimulation
};
