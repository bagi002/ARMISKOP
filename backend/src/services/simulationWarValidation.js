import { validationError } from './warErrors.js';

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw validationError(`${fieldLabel} mora biti pozitivan cijeli broj.`, 'invalid_integer');
  }

  return parsed;
}

function parseOptionalPositiveInteger(value, fieldLabel) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return parsePositiveInteger(value, fieldLabel);
}

function normalizeRequiredText(value, label, maxLength) {
  const normalizedValue = typeof value === 'string' ? value.trim() : '';

  if (!normalizedValue) {
    throw validationError(`${label} je obavezan.`, 'missing_text');
  }

  if (normalizedValue.length > maxLength) {
    throw validationError(`${label} može imati najviše ${maxLength} karaktera.`, 'text_too_long');
  }

  return normalizedValue;
}

function normalizeOptionalText(value, label, maxLength) {
  const normalizedValue = typeof value === 'string' ? value.trim() : '';

  if (normalizedValue.length > maxLength) {
    throw validationError(`${label} može imati najviše ${maxLength} karaktera.`, 'text_too_long');
  }

  return normalizedValue;
}

function normalizeIdList(value, label, { allowEmpty = false } = {}) {
  if (!Array.isArray(value) || (value.length === 0 && !allowEmpty)) {
    throw validationError(`${label} mora imati najmanje jednu stavku.`, 'empty_selection');
  }

  const normalizedIds = value.map((item) => parsePositiveInteger(item, `ID u polju "${label}"`));

  if (new Set(normalizedIds).size !== normalizedIds.length) {
    throw validationError(`${label} sadrži istu stavku više puta.`, 'duplicate_selection');
  }

  return normalizedIds;
}

function normalizeSideKey(value, label) {
  if (value !== 'A' && value !== 'B') {
    throw validationError(`${label} mora biti "A" ili "B".`, 'invalid_side');
  }

  return value;
}

function ensureObjectPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw validationError('Podaci zahtjeva su neispravni.', 'invalid_payload');
  }

  return payload;
}

export {
  ensureObjectPayload,
  normalizeIdList,
  normalizeOptionalText,
  normalizeRequiredText,
  normalizeSideKey,
  parseOptionalPositiveInteger,
  parsePositiveInteger
};
