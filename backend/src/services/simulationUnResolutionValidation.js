import { normalizeUnRules } from '../repositories/simulationUnRuleCatalog.js';

function parsePositiveInteger(value, label) {
  const normalizedValue = Number(value);

  if (!Number.isInteger(normalizedValue) || normalizedValue <= 0) {
    throw new Error(`${label} mora biti pozitivan ceo broj.`);
  }

  return normalizedValue;
}

function normalizeResolutionPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci UN rezolucije su neispravni.');
  }

  const title = payload.title?.trim();
  const description = payload.description?.trim();

  if (!title) {
    throw new Error('Naziv rezolucije je obavezan.');
  }

  if (!description) {
    throw new Error('Obrazlozenje rezolucije je obavezno.');
  }

  const targetScope = payload.targetScope === 'state' ? 'state' : 'global';

  return {
    title,
    description,
    proposerStateId: parsePositiveInteger(payload.proposerStateId, 'Predlagac rezolucije'),
    targetScope,
    targetStateId: targetScope === 'state' ? parsePositiveInteger(payload.targetStateId, 'Ciljna clanica') : null,
    rules: normalizeUnRules(payload.rules)
  };
}

export { normalizeResolutionPayload, parsePositiveInteger };
