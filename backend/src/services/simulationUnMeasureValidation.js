import { UN_MEASURE_LIMITS, isUnWarMeasureType } from '../../../shared/un/unMeasureCatalog.js';

const MEASURE_LABELS = Object.freeze({
  war_entry: 'Obaveza ulaska u rat',
  economic_aid: 'Ekonomska pomoc',
  war_neutrality: 'Zabrana ulaska u rat',
  arms_trade_embargo: 'Embargo na trgovinu oruzjem',
  financial_sanctions: 'Finansijske sankcije'
});

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`${label} mora biti pozitivan ceo broj.`);
  }
  return id;
}

function parseStateIds(value, measureType) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Mera "${MEASURE_LABELS[measureType]}" mora imati bar jednu drzavu.`);
  }
  if (value.length > UN_MEASURE_LIMITS.maxStates) {
    throw new Error(`Mera moze obuhvatiti najvise ${UN_MEASURE_LIMITS.maxStates} drzava.`);
  }
  const ids = value.map((stateId) => parseId(stateId, 'Drzava mere'));
  if (new Set(ids).size !== ids.length) {
    throw new Error('Ista drzava ne moze biti navedena vise puta u meri.');
  }
  return ids;
}

function parseAid(measure) {
  const amount = Number(measure.amountPerState);
  if (!Number.isFinite(amount) || amount <= 0 || amount > UN_MEASURE_LIMITS.maxAidAmount) {
    throw new Error('Iznos pomoci po drzavi mora biti pozitivan broj u EUR.');
  }
  const installments = Number(measure.installmentCount);
  const { minInstallments, maxInstallments } = UN_MEASURE_LIMITS;
  if (!Number.isInteger(installments) || installments < minInstallments || installments > maxInstallments) {
    throw new Error(`Broj rata pomoci mora biti ceo broj od ${minInstallments} do ${maxInstallments}.`);
  }
  return { amountPerState: Math.round(amount * 100) / 100, installmentCount: installments };
}

function normalizeUnMeasure(measureType, measure) {
  if (!measure || typeof measure !== 'object') {
    throw new Error(`Parametri mere "${MEASURE_LABELS[measureType]}" su obavezni.`);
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
    normalized.warId = parseId(measure.warId, 'Rat mere');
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

function normalizeUnMeasurePayload(payload, title, description, proposerStateId) {
  if (Array.isArray(payload.rules) && payload.rules.length > 0) {
    throw new Error('Rezolucija sa merom ne moze istovremeno sadrzati trajna pravila.');
  }

  return {
    title,
    description,
    resolutionType: payload.resolutionType,
    storageResolutionType: 'policy',
    proposerStateId,
    repealsResolutionId: null,
    replacesResolutionId: null,
    targetScope: 'global',
    targetStateId: null,
    measure: normalizeUnMeasure(payload.resolutionType, payload.measure),
    rules: []
  };
}

export { MEASURE_LABELS, normalizeUnMeasurePayload };
