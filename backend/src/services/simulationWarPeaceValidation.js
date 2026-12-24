import { PEACE_CLAUSE_LIMITS, PEACE_CLAUSE_TYPES } from '../../../shared/peace/peaceClauseCatalog.js';
import { validationError } from './warErrors.js';
import { normalizeOptionalMapCells } from './simulationWarPeaceTerritoryValidation.js';
import { EXTENDED_CLAUSE_NORMALIZERS, parsePositiveMoney } from './simulationWarPeaceClauseValidation.js';
import {
  ensureObjectPayload,
  parseOptionalPositiveInteger,
  parsePositiveInteger
} from './simulationWarValidation.js';

const PEACE_TYPES = new Set(['partial', 'comprehensive', 'ceasefire']);
const CLAUSE_TYPES = new Set(PEACE_CLAUSE_TYPES);
const MAX_PEACE_CLAUSES = 20;

function normalizePeaceAgreementType(value) {
  const type = value === undefined ? 'partial' : value;

  if (!PEACE_TYPES.has(type)) {
    throw validationError('Tip sporazuma nije podržan.', 'invalid_peace_type');
  }

  return type;
}

function normalizeCeasefireDurationMonths(value) {
  const durationMonths = parsePositiveInteger(value, 'Trajanje prekida vatre');

  if (durationMonths % 3 !== 0 || durationMonths > 120) {
    throw validationError(
      'Prekid vatre mora trajati od 3 do 120 mjeseci, u koracima od po 3 mjeseca.',
      'invalid_ceasefire_duration'
    );
  }

  return durationMonths;
}

const parsePositiveAmount = parsePositiveMoney;

function normalizeTerritoryClause(clause) {
  const mapCells = normalizeOptionalMapCells(clause.mapCells);
  return {
    type: 'territory_transfer',
    fromParticipantId: parsePositiveInteger(clause.fromParticipantId, 'Davalac teritorije'),
    toParticipantId: parsePositiveInteger(clause.toParticipantId, 'Primalac teritorije'),
    fromTerritorialStateId: parseOptionalPositiveInteger(
      clause.fromTerritorialStateId,
      'Teritorijalni nosilac davaoca'
    ),
    toTerritorialStateId: parseOptionalPositiveInteger(
      clause.toTerritorialStateId,
      'Teritorijalni nosilac primaoca'
    ),
    amountKm2: mapCells.length > 0 ? null : parsePositiveInteger(clause.amountKm2, 'Količina teritorije'),
    mapAnchor: mapCells.length > 0 ? null : parseOptionalMapAnchor(clause.mapAnchor),
    mapCells
  };
}

function parseOptionalMapAnchor(anchor) {
  if (!anchor || typeof anchor !== 'object') return null;
  const x = Number(anchor.x);
  const y = Number(anchor.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const widthFactor = Number(anchor.widthFactor);
  return { x, y, widthFactor: Number.isFinite(widthFactor) ? widthFactor : null };
}

function normalizeReparationClause(clause) {
  const installmentCount = parsePositiveInteger(clause.installmentCount, 'Broj rata reparacije');

  if (installmentCount > PEACE_CLAUSE_LIMITS.installments.max) {
    throw validationError('Reparacija može imati najviše 120 rata.', 'invalid_reparation_installments');
  }

  return {
    type: 'reparation',
    debtorParticipantId: parsePositiveInteger(clause.debtorParticipantId, 'Dužnik reparacije'),
    creditorParticipantId: parsePositiveInteger(clause.creditorParticipantId, 'Povjerilac reparacije'),
    totalAmount: parsePositiveAmount(clause.totalAmount, 'Ukupan iznos reparacije'),
    installmentCount
  };
}

function normalizeConfederationClause(clause) {
  return {
    type: 'confederation_withdrawal',
    confederationParticipantId: parsePositiveInteger(
      clause.confederationParticipantId,
      'Konfederacija iz odredbe'
    ),
    memberStateId: parsePositiveInteger(clause.memberStateId, 'Članica koja istupa')
  };
}

function normalizePeaceClause(value, index) {
  const clause = ensureObjectPayload(value);

  if (clause.type === 'general') {
    throw validationError(
      `Odredba #${index + 1}: opšte odredbe bez parametara više nisu podržane. Izaberi odredbu sa konkretnim posljedicama.`,
      'peace_general_clause_removed'
    );
  }

  if (!CLAUSE_TYPES.has(clause.type)) {
    throw validationError(`Tip odredbe #${index + 1} nije podržan.`, 'invalid_peace_clause_type');
  }

  if (EXTENDED_CLAUSE_NORMALIZERS[clause.type]) return EXTENDED_CLAUSE_NORMALIZERS[clause.type](clause);
  if (clause.type === 'territory_transfer') return normalizeTerritoryClause(clause);
  if (clause.type === 'territory_restoration') return { type: 'territory_restoration' };
  if (clause.type === 'reparation') return normalizeReparationClause(clause);
  return normalizeConfederationClause(clause);
}

function normalizePeaceClauses(value) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value) || value.length > MAX_PEACE_CLAUSES) {
    throw validationError(`Sporazum može imati najviše ${MAX_PEACE_CLAUSES} odredbi.`, 'invalid_peace_clauses');
  }

  const clauses = value.map(normalizePeaceClause);
  const restorationCount = clauses.filter((clause) => clause.type === 'territory_restoration').length;

  if (restorationCount > 1) {
    throw validationError(
      'Sporazum može imati najviše jednu odredbu o poništavanju teritorijalnih promjena.',
      'duplicate_territory_restoration'
    );
  }

  const restoredIds = clauses.filter((clause) => clause.type === 'state_restoration').map((clause) => clause.restoredStateId);
  if (new Set(restoredIds).size !== restoredIds.length) {
    throw validationError('Sporazum može obnoviti istu državu samo jednom.', 'duplicate_state_restoration');
  }

  return clauses;
}

export {
  normalizeCeasefireDurationMonths,
  normalizePeaceAgreementType,
  normalizePeaceClauses,
  parsePositiveAmount
};
