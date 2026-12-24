import {
  PEACE_CLAUSE_LIMITS,
  PEACE_WEAPON_CATEGORIES,
  isIntegerInRange,
  isValidObligationMonths
} from '../../../shared/peace/peaceClauseCatalog.js';
import { validationError } from './warErrors.js';
import { normalizeOptionalMapCells } from './simulationWarPeaceTerritoryValidation.js';
import { parsePositiveInteger } from './simulationWarValidation.js';

function parsePositiveMoney(value, label) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw validationError(`${label} mora biti pozitivan broj.`, 'invalid_amount');
  }
  return amount;
}

function parseDurationMonths(value, label) {
  const { min, max, step } = PEACE_CLAUSE_LIMITS.obligationMonths;
  if (!isValidObligationMonths(value)) {
    throw validationError(
      `${label} mora biti od ${min} do ${max} mjeseci, u koracima od po ${step} mjeseca.`,
      'invalid_obligation_duration'
    );
  }
  return Number(value);
}

function parseIntegerInRange(value, limits, label, code) {
  if (!isIntegerInRange(value, limits)) {
    throw validationError(`${label} mora biti cijeli broj od ${limits.min} do ${limits.max}.`, code);
  }
  return Number(value);
}

function parseWeaponCategory(value) {
  if (!Object.hasOwn(PEACE_WEAPON_CATEGORIES, value)) {
    throw validationError('Kategorija naoružanja nije podržana.', 'invalid_weapon_category');
  }
  return value;
}

function ensureDistinct(firstId, secondId, message, code) {
  if (firstId === secondId) throw validationError(message, code);
}

function normalizeLumpSumClause(clause) {
  const payerParticipantId = parsePositiveInteger(clause.payerParticipantId, 'Platilac');
  const payeeParticipantId = parsePositiveInteger(clause.payeeParticipantId, 'Primalac isplate');
  ensureDistinct(payerParticipantId, payeeParticipantId, 'Platilac i primalac moraju biti različiti.', 'invalid_payment_actors');
  return { type: 'lump_sum_payment', payerParticipantId, payeeParticipantId, amount: parsePositiveMoney(clause.amount, 'Iznos isplate') };
}

function normalizeTributeClause(clause) {
  const debtorParticipantId = parsePositiveInteger(clause.debtorParticipantId, 'Država koja plaća danak');
  const creditorParticipantId = parsePositiveInteger(clause.creditorParticipantId, 'Država koja prima danak');
  ensureDistinct(debtorParticipantId, creditorParticipantId, 'Platilac i primalac danka moraju biti različiti.', 'invalid_tribute_actors');
  return {
    type: 'income_tribute',
    debtorParticipantId,
    creditorParticipantId,
    percent: parseIntegerInRange(clause.percent, PEACE_CLAUSE_LIMITS.tributePercent, 'Procenat danka', 'invalid_tribute_percent'),
    durationMonths: parseDurationMonths(clause.durationMonths, 'Trajanje danka')
  };
}

function normalizeDisarmamentClause(clause) {
  return {
    type: 'disarmament',
    participantId: parsePositiveInteger(clause.participantId, 'Država koja se razoružava'),
    category: parseWeaponCategory(clause.category),
    percent: parseIntegerInRange(clause.percent, PEACE_CLAUSE_LIMITS.disarmamentPercent, 'Procenat razoružanja', 'invalid_disarmament_percent')
  };
}

function normalizeArmsLimitationClause(clause) {
  return {
    type: 'arms_limitation',
    participantId: parsePositiveInteger(clause.participantId, 'Država pod ograničenjem'),
    category: parseWeaponCategory(clause.category),
    maxQuantity: parseIntegerInRange(clause.maxQuantity, PEACE_CLAUSE_LIMITS.maxQuantity, 'Najveća dozvoljena količina', 'invalid_max_quantity'),
    durationMonths: parseDurationMonths(clause.durationMonths, 'Trajanje ograničenja')
  };
}

function normalizeNonAggressionClause(clause) {
  const firstParticipantId = parsePositiveInteger(clause.firstParticipantId, 'Prva strana pakta');
  const secondParticipantId = parsePositiveInteger(clause.secondParticipantId, 'Druga strana pakta');
  ensureDistinct(firstParticipantId, secondParticipantId, 'Pakt o nenapadanju zahtijeva dvije različite države.', 'invalid_pact_actors');
  return { type: 'non_aggression', firstParticipantId, secondParticipantId, durationMonths: parseDurationMonths(clause.durationMonths, 'Trajanje pakta') };
}

function normalizeDemilitarizedZoneClause(clause) {
  const mapCells = normalizeOptionalMapCells(clause.mapCells);
  if (mapCells.length < PEACE_CLAUSE_LIMITS.zoneCells.min) {
    throw validationError('Demilitarizovana zona mora imati bar jednu ćeliju na mapi.', 'demilitarized_zone_empty');
  }
  return { type: 'demilitarized_zone', mapCells, durationMonths: parseDurationMonths(clause.durationMonths, 'Trajanje zone') };
}

function normalizeStateRestorationClause(clause) {
  const mapCells = normalizeOptionalMapCells(clause.mapCells);
  if (mapCells.length === 0) {
    throw validationError('Obnova države zahtijeva bar jednu izabranu ćeliju na mapi.', 'state_restoration_empty');
  }
  const fromTerritorialStateId = clause.fromTerritorialStateId ? parsePositiveInteger(clause.fromTerritorialStateId, 'Članica koja ustupa') : null;
  return {
    type: 'state_restoration',
    fromParticipantId: parsePositiveInteger(clause.fromParticipantId, 'Davalac teritorije'),
    fromTerritorialStateId,
    restoredStateId: parsePositiveInteger(clause.restoredStateId, 'Država koja se obnavlja'),
    mapCells
  };
}

function normalizeConfederationTerritoryAssignClause(clause) {
  const mapCells = normalizeOptionalMapCells(clause.mapCells);
  if (mapCells.length === 0) {
    throw validationError('Raspodjela federalne teritorije zahtijeva bar jednu ćeliju.', 'confederation_territory_empty');
  }
  return {
    type: 'confederation_territory_assign',
    confederationParticipantId: parsePositiveInteger(clause.confederationParticipantId, 'Konfederacija'),
    toParticipantId: parsePositiveInteger(clause.toParticipantId, 'Republika primaoc'),
    toStateId: clause.toStateId ? parsePositiveInteger(clause.toStateId, 'Ciljna republika') : null,
    mapCells,
    recognize: clause.recognize !== false
  };
}

const EXTENDED_CLAUSE_NORMALIZERS = {
  state_restoration: normalizeStateRestorationClause,
  lump_sum_payment: normalizeLumpSumClause,
  income_tribute: normalizeTributeClause,
  disarmament: normalizeDisarmamentClause,
  arms_limitation: normalizeArmsLimitationClause,
  non_aggression: normalizeNonAggressionClause,
  demilitarized_zone: normalizeDemilitarizedZoneClause,
  confederation_territory_assign: normalizeConfederationTerritoryAssignClause
};

export { EXTENDED_CLAUSE_NORMALIZERS, parsePositiveMoney };
