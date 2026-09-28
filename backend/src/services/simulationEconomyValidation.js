import { validationError } from './warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from './simulationWarValidation.js';
import { MAX_CITY_NAME_LENGTH } from './simulationMapPayload.js';

const MAX_FACTORY_NAME_LENGTH = 60;

function normalizeCityName(payload) {
  const name = String(ensureObjectPayload(payload).name ?? '').trim();
  if (name === '') throw validationError('Ime grada je obavezno.', 'city_name_required');
  if (name.length > MAX_CITY_NAME_LENGTH) {
    throw validationError(`Ime grada moze imati najvise ${MAX_CITY_NAME_LENGTH} karaktera.`, 'city_name_too_long');
  }
  return name;
}

function normalizeInfrastructurePoints(payload, maxPoints) {
  const points = Number(ensureObjectPayload(payload).points);
  if (!Number.isInteger(points) || points < 1) {
    throw validationError('Broj poena infrastrukture mora biti pozitivan ceo broj.', 'invalid_infrastructure_points');
  }
  if (points > maxPoints) {
    throw validationError(`Jednim ulaganjem moze se dodati najvise ${maxPoints} poena.`, 'infrastructure_points_out_of_range');
  }
  return points;
}

function normalizeFactoryXpPoints(payload, maxPoints) {
  const points = Number(ensureObjectPayload(payload).points);
  if (!Number.isInteger(points) || points < 1) {
    throw validationError('Broj XP poena fabrike mora biti pozitivan ceo broj.', 'invalid_factory_points');
  }
  if (points > maxPoints) {
    throw validationError(`Jednim ulaganjem fabrika moze dobiti najvise ${maxPoints} XP poena.`, 'factory_points_out_of_range');
  }
  return points;
}

function normalizeFactoryName(payload, fallbackName) {
  const name = String(payload?.name ?? '').trim();
  if (name.length > MAX_FACTORY_NAME_LENGTH) {
    throw validationError(`Ime fabrike moze imati najvise ${MAX_FACTORY_NAME_LENGTH} karaktera.`, 'factory_name_too_long');
  }
  return name || fallbackName;
}

function normalizeFactoryRename(payload) {
  const name = normalizeFactoryName(ensureObjectPayload(payload), '');
  if (name === '') throw validationError('Ime fabrike je obavezno.', 'factory_name_required');
  return name;
}

export {
  normalizeCityName,
  normalizeFactoryName,
  normalizeFactoryRename,
  normalizeFactoryXpPoints,
  normalizeInfrastructurePoints,
  parsePositiveInteger
};
