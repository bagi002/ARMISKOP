import { validationError } from './warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from './simulationWarValidation.js';
import { MAX_CITY_NAME_LENGTH } from './simulationMapPayload.js';

const MAX_FACTORY_NAME_LENGTH = 60;

function normalizeCityName(payload) {
  const name = String(ensureObjectPayload(payload).name ?? '').trim();
  if (name === '') throw validationError('Ime grada je obavezno.', 'city_name_required');
  if (name.length > MAX_CITY_NAME_LENGTH) {
    throw validationError(`Ime grada može imati najviše ${MAX_CITY_NAME_LENGTH} karaktera.`, 'city_name_too_long');
  }
  return name;
}

function normalizeInfrastructurePoints(payload, maxPoints) {
  const points = Number(ensureObjectPayload(payload).points);
  if (!Number.isInteger(points) || points < 1) {
    throw validationError('Broj poena infrastrukture mora biti pozitivan cijeli broj.', 'invalid_infrastructure_points');
  }
  if (points > maxPoints) {
    throw validationError(`Jednim ulaganjem može se dodati najviše ${maxPoints} poena.`, 'infrastructure_points_out_of_range');
  }
  return points;
}

function normalizeFactoryXpPoints(payload, maxPoints) {
  const points = Number(ensureObjectPayload(payload).points);
  if (!Number.isInteger(points) || points < 1) {
    throw validationError('Broj XP poena fabrike mora biti pozitivan cijeli broj.', 'invalid_factory_points');
  }
  if (points > maxPoints) {
    throw validationError(`Jednim ulaganjem fabrika može dobiti najviše ${maxPoints} XP poena.`, 'factory_points_out_of_range');
  }
  return points;
}

function normalizeFactoryName(payload, fallbackName) {
  const name = String(payload?.name ?? '').trim();
  if (name.length > MAX_FACTORY_NAME_LENGTH) {
    throw validationError(`Ime fabrike može imati najviše ${MAX_FACTORY_NAME_LENGTH} karaktera.`, 'factory_name_too_long');
  }
  return name || fallbackName;
}

function normalizeFactoryRename(payload) {
  const name = normalizeFactoryName(ensureObjectPayload(payload), '');
  if (name === '') throw validationError('Ime fabrike je obavezno.', 'factory_name_required');
  return name;
}

function normalizeDevelopmentXpPoints(payload, maxPoints) {
  const points = Number(ensureObjectPayload(payload).points);
  if (!Number.isInteger(points) || points < 1 || points > maxPoints) {
    throw validationError(`Ulaganje u razvojnu kompaniju mora biti od 1 do ${maxPoints} XP poena.`, 'invalid_development_points');
  }
  return points;
}

function normalizeDevelopmentName(payload, fallbackName = '') {
  const name = String(ensureObjectPayload(payload).name ?? '').trim() || fallbackName;
  if (name === '') throw validationError('Ime razvojne kompanije je obavezno.', 'development_name_required');
  if (name.length > MAX_FACTORY_NAME_LENGTH) {
    throw validationError(`Ime razvojne kompanije može imati najviše ${MAX_FACTORY_NAME_LENGTH} karaktera.`, 'development_name_too_long');
  }
  return name;
}

export {
  normalizeDevelopmentName,
  normalizeDevelopmentXpPoints,
  normalizeCityName,
  normalizeFactoryName,
  normalizeFactoryRename,
  normalizeFactoryXpPoints,
  normalizeInfrastructurePoints,
  parsePositiveInteger
};
