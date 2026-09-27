import { normalizeUnRules } from '../repositories/simulationUnRuleCatalog.js';
import { UN_MEASURE_TYPES, isUnMeasureType } from '../../../shared/un/unMeasureCatalog.js';
import { normalizeUnMeasurePayload } from './simulationUnMeasureValidation.js';

function parsePositiveInteger(value, label) {
  const normalizedValue = Number(value);

  if (!Number.isInteger(normalizedValue) || normalizedValue <= 0) {
    throw new Error(`${label} mora biti pozitivan ceo broj.`);
  }

  return normalizedValue;
}

// Mandat nema trajne mere; cuva se kao policy bez pravila sa vezom ka ratu i strani.
function normalizeWarMandatePayload(payload, title, description) {
  if (Array.isArray(payload.rules) && payload.rules.length > 0) {
    throw new Error('Rezolucija o mandatu UN vojske ne moze sadrzati trajne mere.');
  }

  if (payload.warMandateSide !== 'A' && payload.warMandateSide !== 'B') {
    throw new Error('Strana rata za mandat UN vojske mora biti "A" ili "B".');
  }

  return {
    title,
    description,
    resolutionType: 'war_mandate',
    storageResolutionType: 'policy',
    proposerStateId: parsePositiveInteger(payload.proposerStateId, 'Predlagac rezolucije'),
    repealsResolutionId: null,
    replacesResolutionId: null,
    targetScope: 'global',
    targetStateId: null,
    warMandateWarId: parsePositiveInteger(payload.warMandateWarId, 'Rat za mandat UN vojske'),
    warMandateSide: payload.warMandateSide,
    rules: []
  };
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

  const resolutionType = payload.resolutionType ?? 'policy';

  if (isUnMeasureType(resolutionType)) {
    return normalizeUnMeasurePayload(
      payload,
      title,
      description,
      parsePositiveInteger(payload.proposerStateId, 'Predlagac rezolucije')
    );
  }

  if (!['policy', 'replacement', 'repeal', 'war_mandate'].includes(resolutionType)) {
    throw new Error(
      `Vrsta UN rezolucije mora biti "policy", "replacement", "repeal", "war_mandate" ili jedna od mera: ${UN_MEASURE_TYPES.join(', ')}.`
    );
  }

  if (resolutionType === 'war_mandate') {
    return normalizeWarMandatePayload(payload, title, description);
  }

  if (resolutionType === 'repeal') {
    if (Array.isArray(payload.rules) && payload.rules.length > 0) {
      throw new Error('Rezolucija o ukidanju ne moze sadrzati trajne mere.');
    }

    return {
      title,
      description,
      resolutionType,
      storageResolutionType: 'repeal',
      proposerStateId: parsePositiveInteger(payload.proposerStateId, 'Predlagac rezolucije'),
      repealsResolutionId: parsePositiveInteger(payload.repealsResolutionId, 'Rezolucija koja se ukida'),
      replacesResolutionId: null,
      targetScope: 'global',
      targetStateId: null,
      rules: []
    };
  }

  const targetScope = payload.targetScope === 'state' ? 'state' : 'global';
  const isReplacement = resolutionType === 'replacement';

  return {
    title,
    description,
    resolutionType,
    storageResolutionType: 'policy',
    proposerStateId: parsePositiveInteger(payload.proposerStateId, 'Predlagac rezolucije'),
    repealsResolutionId: null,
    replacesResolutionId: isReplacement
      ? parsePositiveInteger(payload.replacesResolutionId, 'Rezolucija koja se menja')
      : null,
    targetScope,
    targetStateId: targetScope === 'state' ? parsePositiveInteger(payload.targetStateId, 'Ciljna clanica') : null,
    rules: normalizeUnRules(payload.rules)
  };
}

export { normalizeResolutionPayload, parsePositiveInteger };
