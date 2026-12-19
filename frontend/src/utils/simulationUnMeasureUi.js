import { UN_MEASURE_LIMITS, isUnMeasureType, isUnWarMeasureType } from '../../../shared/un/unMeasureCatalog.js';

const unMeasureTypeOptions = [
  { value: 'war_entry', label: 'Obaveza ulaska u rat',
    effect: 'Usvajanjem izabrane članice odmah ulaze u rat na zadatu stranu (osim ako ih u tome sprječava pakt o nenapadanju ili zabrana UN).' },
  { value: 'economic_aid', label: 'Ekonomska pomoć',
    effect: 'UN trezor svakom primaocu isplaćuje zadati iznos u ratama, po jednu ratu svaki potez; ako trezor nema dovoljno, rata se odlaze.' },
  { value: 'war_neutrality', label: 'Zabrana ulaska u rat',
    effect: 'Dok rat traje, izabrane članice ne mogu uci u taj rat ni na jednu stranu.' },
  { value: 'arms_trade_embargo', label: 'Embargo na trgovinu oružjem',
    effect: 'Izabrane članice ne mogu prodavati naoružanje (ni trecoj strani ni državama) niti ga kupovati od drugih država.' },
  { value: 'financial_sanctions', label: 'Finansijske sankcije',
    effect: 'Izabrane članice ne mogu slati niti primati transfere budžeta i kredite između država.' }
];

const warEntryOutcomeLabels = {
  joined: 'usla u rat',
  already_active: 'već je bila na toj strani',
  opposing_side: 'preskočena - ratuje na suprotnoj strani',
  blocked: 'preskočena - pakt o nenapadanju ili zabrana UN',
  war_inactive: 'preskočena - rat je završen'
};

function createEmptyMeasureDraft() {
  return { measureType: '', warId: '', warSide: '', stateIds: [], amountPerState: '', installmentCount: 4 };
}

function resolveMeasureOption(measureType) {
  return unMeasureTypeOptions.find((option) => option.value === measureType) ?? null;
}

function validateMeasureDraft(measure) {
  const { measureType } = measure;
  const label = resolveMeasureOption(measureType)?.label ?? 'Mjera';
  if (measure.stateIds.length === 0) return `${label}: izaberi bar jednu članicu na koju se mjera odnosi.`;
  if (measure.stateIds.length > UN_MEASURE_LIMITS.maxStates) return `${label}: najviše ${UN_MEASURE_LIMITS.maxStates} članica.`;
  if (isUnWarMeasureType(measureType) && !measure.warId) return `${label}: izaberi aktivan rat.`;
  if (measureType === 'war_entry' && !measure.warSide) return `${label}: izaberi stranu na koju članice ulaze u rat.`;
  if (measureType === 'economic_aid') {
    const amount = Number(measure.amountPerState);
    if (!Number.isFinite(amount) || amount <= 0) return `${label}: iznos po državi mora biti pozitivan broj.`;
    const count = Number(measure.installmentCount);
    if (!Number.isInteger(count) || count < UN_MEASURE_LIMITS.minInstallments || count > UN_MEASURE_LIMITS.maxInstallments) {
      return `${label}: broj rata mora biti od ${UN_MEASURE_LIMITS.minInstallments} do ${UN_MEASURE_LIMITS.maxInstallments}.`;
    }
  }
  return '';
}

function buildMeasurePayload(measure) {
  const { measureType } = measure;
  return {
    measureType,
    stateIds: measure.stateIds.map(Number),
    warId: isUnWarMeasureType(measureType) ? Number(measure.warId) : null,
    warSide: measureType === 'war_entry' ? measure.warSide : null,
    amountPerState: measureType === 'economic_aid' ? Number(measure.amountPerState) : null,
    installmentCount: measureType === 'economic_aid' ? Number(measure.installmentCount) : null
  };
}

function formatEur(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 2 })} EUR`;
}

function describeMeasureCore(measureType, { stateNames, warName, sideName, amountPerState, installmentCount }) {
  const states = stateNames.join(', ') || '-';
  switch (measureType) {
    case 'war_entry':
      return `Obaveza ulaska u rat "${warName}" na stranu ${sideName}: ${states}.`;
    case 'economic_aid':
      return `Ekonomska pomoć iz UN trezora: ${formatEur(amountPerState)} po državi u ${installmentCount} rata za ${states}.`;
    case 'war_neutrality':
      return `Zabrana ulaska u rat "${warName}": ${states}.`;
    case 'arms_trade_embargo':
      return `Embargo na trgovinu oružjem: ${states}.`;
    case 'financial_sanctions':
      return `Finansijske sankcije (zabrana transfera budžeta): ${states}.`;
    default:
      return '';
  }
}

function describeMeasureProgress(measure) {
  if (measure.measureType === 'economic_aid') {
    const deferred = measure.deferredTurns > 0 ? `, odloženo ${measure.deferredTurns} puta zbog trezora` : '';
    return `Isplaćeno ${measure.paidInstallments}/${measure.installmentCount} rata (${formatEur(measure.paidAmount)})${deferred}.`;
  }
  if (measure.measureType === 'war_entry' && Array.isArray(measure.result)) {
    return measure.result.map((entry) => `${entry.stateName}: ${warEntryOutcomeLabels[entry.outcome] ?? entry.outcome}`).join('; ');
  }
  if (isUnWarMeasureType(measure.measureType) && measure.warStatus !== 'active') return 'Rat je završen; mjera više ne važi.';
  return '';
}

function describeUnMeasure(measure) {
  if (!measure) return '';
  const core = describeMeasureCore(measure.measureType, {
    stateNames: measure.states.map((state) => state.stateName),
    warName: measure.warName ?? 'Obrisan rat',
    sideName: measure.warSideName ?? measure.warSide,
    amountPerState: measure.amountPerState,
    installmentCount: measure.installmentCount
  });
  const progress = describeMeasureProgress(measure);
  return progress ? `${core} ${progress}` : core;
}

function describeUnMeasureDraft(measure, memberStates, warOptions) {
  const war = warOptions.find((option) => Number(option.warId) === Number(measure.warId));
  const stateNames = measure.stateIds
    .map((stateId) => memberStates.find((state) => Number(state.stateId) === Number(stateId))?.stateName)
    .filter(Boolean);
  return describeMeasureCore(measure.measureType, {
    stateNames,
    warName: war?.warName ?? '?',
    sideName: measure.warSide ? `${measure.warSide} (${measure.warSide === 'A' ? war?.sideAName : war?.sideBName})` : '?',
    amountPerState: measure.amountPerState,
    installmentCount: measure.installmentCount
  });
}

export {
  buildMeasurePayload,
  createEmptyMeasureDraft,
  describeUnMeasure,
  describeUnMeasureDraft,
  isUnMeasureType,
  isUnWarMeasureType,
  resolveMeasureOption,
  unMeasureTypeOptions,
  validateMeasureDraft
};
