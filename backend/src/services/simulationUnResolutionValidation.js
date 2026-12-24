import { normalizeUnRules } from '../repositories/simulationUnRuleCatalog.js';
import { UN_MEASURE_LIMITS, UN_RESOLUTION_KINDS } from '../../../shared/un/unMeasureCatalog.js';
import { normalizePeacekeepingMission, normalizeUnMeasures, normalizeWarMandate } from './simulationUnMeasureValidation.js';

function parsePositiveInteger(value, label) {
  const normalizedValue = Number(value);

  if (!Number.isInteger(normalizedValue) || normalizedValue <= 0) {
    throw new Error(`${label} mora biti pozitivan cijeli broj.`);
  }

  return normalizedValue;
}

function parseSupersededIds(value, resolutionKind) {
  const ids = (Array.isArray(value) ? value : []).map((id) => parsePositiveInteger(id, 'Rezolucija koja prestaje da važi'));

  if (new Set(ids).size !== ids.length) {
    throw new Error('Ista rezolucija ne može biti navedena više puta.');
  }
  if (ids.length > UN_MEASURE_LIMITS.maxSupersededResolutions) {
    throw new Error(`Rezolucija može izmijeniti ili ukinuti najviše ${UN_MEASURE_LIMITS.maxSupersededResolutions} rezolucija.`);
  }
  if (resolutionKind === 'new' && ids.length > 0) {
    throw new Error('Nova rezolucija ne mijenja i ne ukida druge rezolucije; izaberi vrstu "izmjena" ili "ukidanje".');
  }
  if (resolutionKind !== 'new' && ids.length === 0) {
    throw new Error(resolutionKind === 'repeal' ? 'Izaberi bar jednu rezoluciju koja se ukida.' : 'Izaberi bar jednu rezoluciju koja se mijenja.');
  }

  return ids;
}

// Odobravanje predloga MMF kredita je jednokratna odredba rezolucije (REQ-SW-257).
function parseImfLoanIds(value) {
  const ids = (Array.isArray(value) ? value : []).map((id) => parsePositiveInteger(id, 'MMF kredit'));
  if (new Set(ids).size !== ids.length) throw new Error('Isti MMF kredit ne može biti naveden više puta.');
  return ids;
}

// Rezolucija = vrsta (nova, izmena, ukidanje) + odredbe: trajna pravila, mere sa parametrima i mandat UN vojske (REQ-SW-203).
function normalizeResolutionPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci UN rezolucije su neispravni.');
  }

  const title = payload.title?.trim();
  const description = payload.description?.trim();

  if (!title) throw new Error('Naziv rezolucije je obavezan.');
  if (!description) throw new Error('Obrazloženje rezolucije je obavezno.');

  const resolutionKind = payload.resolutionKind ?? 'new';

  if (!UN_RESOLUTION_KINDS.includes(resolutionKind)) {
    throw new Error('Vrsta UN rezolucije mora biti "new", "amendment" ili "repeal".');
  }

  const supersedesResolutionIds = parseSupersededIds(payload.supersedesResolutionIds, resolutionKind);
  const rules = normalizeUnRules(payload.rules ?? [], {
    targetScope: payload.targetScope === 'state' ? 'state' : 'global',
    targetStateId: payload.targetStateId
  });
  const measures = normalizeUnMeasures(payload.measures);
  const warMandate = normalizeWarMandate(payload.warMandate);
  const peacekeepingMission = normalizePeacekeepingMission(payload.peacekeepingMission);
  const imfLoanIds = parseImfLoanIds(payload.imfLoanIds);
  const provisionCount = rules.length + measures.length + (warMandate ? 1 : 0)
    + (peacekeepingMission ? 1 : 0) + imfLoanIds.length;

  if (resolutionKind === 'repeal' && provisionCount > 0) {
    throw new Error('Rezolucija o ukidanju ne može sadržati odredbe; za nova pravila izaberi vrstu "izmjena".');
  }
  if (resolutionKind !== 'repeal' && provisionCount === 0) {
    throw new Error('Rezolucija mora sadržati bar jednu odredbu (pravilo, mjeru, mandat, mirovnu misiju ili MMF kredit).');
  }

  return {
    title,
    description,
    resolutionKind,
    storageResolutionType: resolutionKind === 'repeal' ? 'repeal' : 'policy',
    proposerStateId: parsePositiveInteger(payload.proposerStateId, 'Predlagač rezolucije'),
    supersedesResolutionIds,
    rules,
    measures,
    warMandate,
    peacekeepingMission,
    imfLoanIds
  };
}

export { normalizeResolutionPayload, parsePositiveInteger };
