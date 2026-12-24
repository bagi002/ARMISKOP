import { UN_MEASURE_LIMITS, isUnMeasureType, isUnWarMeasureType } from '../../../shared/un/unMeasureCatalog.js';
import { normalizePeacekeepingMission } from '../../../shared/un/peacekeepingPolicy.js';
import { normalizeWarMandateMissionMode } from '../../../shared/un/warMandateMissionPolicy.js';

const MEASURE_LABELS = Object.freeze({
  war_entry: 'Obaveza ulaska u rat',
  economic_aid: 'Ekonomska pomoć',
  war_neutrality: 'Zabrana ulaska u rat',
  arms_trade_embargo: 'Embargo na trgovinu oružjem',
  financial_sanctions: 'Finansijske sankcije'
});

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`${label} mora biti pozitivan cijeli broj.`);
  }
  return id;
}

function parseStateIds(value, measureType) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Mjera "${MEASURE_LABELS[measureType]}" mora imati bar jednu državu.`);
  }
  if (value.length > UN_MEASURE_LIMITS.maxStates) {
    throw new Error(`Mjera može obuhvatiti najviše ${UN_MEASURE_LIMITS.maxStates} država.`);
  }
  const ids = value.map((stateId) => parseId(stateId, 'Država mjere'));
  if (new Set(ids).size !== ids.length) {
    throw new Error('Ista država ne može biti navedena više puta u mjeri.');
  }
  return ids;
}

function parseAid(measure) {
  const amount = Number(measure.amountPerState);
  if (!Number.isFinite(amount) || amount <= 0 || amount > UN_MEASURE_LIMITS.maxAidAmount) {
    throw new Error('Iznos pomoći po državi mora biti pozitivan broj u EUR.');
  }
  const installments = Number(measure.installmentCount);
  const { minInstallments, maxInstallments } = UN_MEASURE_LIMITS;
  if (!Number.isInteger(installments) || installments < minInstallments || installments > maxInstallments) {
    throw new Error(`Broj rata pomoći mora biti cijeli broj od ${minInstallments} do ${maxInstallments}.`);
  }
  return { amountPerState: Math.round(amount * 100) / 100, installmentCount: installments };
}

function normalizeUnMeasure(measureType, measure) {
  if (!measure || typeof measure !== 'object') {
    throw new Error(`Parametri mjere "${MEASURE_LABELS[measureType]}" su obavezni.`);
  }
  const normalized = {
    measureType,
    stateIds: parseStateIds(measure.stateIds, measureType),
    warId: null,
    warSide: null,
    amountPerState: null,
    installmentCount: null
  };

  if (isUnWarMeasureType(measureType)) {
    normalized.warId = parseId(measure.warId, 'Rat mjere');
  }
  if (measureType === 'war_entry') {
    if (measure.warSide !== 'A' && measure.warSide !== 'B') {
      throw new Error('Strana rata za obavezu ulaska mora biti "A" ili "B".');
    }
    normalized.warSide = measure.warSide;
  }
  if (measureType === 'economic_aid') {
    Object.assign(normalized, parseAid(measure));
  }
  return normalized;
}

// Lista mera kao odredbi rezolucije; svaka mera nosi svoj tip (REQ-SW-203).
function normalizeUnMeasures(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error('Mjere rezolucije moraju biti lista.');
  if (value.length > UN_MEASURE_LIMITS.maxMeasures) {
    throw new Error(`Rezolucija može sadržati najviše ${UN_MEASURE_LIMITS.maxMeasures} mjera sa parametrima.`);
  }
  return value.map((measure) => {
    if (!isUnMeasureType(measure?.measureType)) {
      throw new Error(`Vrsta mjere mora biti jedna od: ${Object.keys(MEASURE_LABELS).join(', ')}.`);
    }
    return normalizeUnMeasure(measure.measureType, measure);
  });
}

// Mandat UN vojske: rat, strana i tip misije (REQ-SW-126, REQ-SW-556).
function normalizeWarMandate(value) {
  if (value === undefined || value === null) return null;
  if (value.side !== 'A' && value.side !== 'B') {
    throw new Error('Strana rata za mandat UN vojske mora biti "A" ili "B".');
  }
  return {
    warId: parseId(value.warId, 'Rat za mandat UN vojske'),
    side: value.side,
    missionMode: normalizeWarMandateMissionMode(value.missionMode)
  };
}

export { MEASURE_LABELS, normalizePeacekeepingMission, normalizeUnMeasures, normalizeWarMandate };
