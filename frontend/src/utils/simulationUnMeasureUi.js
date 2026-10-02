import { UN_MEASURE_LIMITS, isUnMeasureType, isUnWarMeasureType } from '../../../shared/un/unMeasureCatalog.js';

const unMeasureTypeOptions = [
  { value: 'war_entry', label: 'Obaveza ulaska u rat',
    effect: 'Usvajanjem izabrane clanice odmah ulaze u rat na zadatu stranu (osim ako ih u tome sprecava pakt o nenapadanju ili zabrana UN).' },
  { value: 'economic_aid', label: 'Ekonomska pomoc',
    effect: 'UN trezor svakom primaocu isplacuje zadati iznos u ratama, po jednu ratu svaki potez; ako trezor nema dovoljno, rata se odlaze.' },
  { value: 'war_neutrality', label: 'Zabrana ulaska u rat',
    effect: 'Dok rat traje, izabrane clanice ne mogu uci u taj rat ni na jednu stranu.' },
  { value: 'arms_trade_embargo', label: 'Embargo na trgovinu oruzjem',
    effect: 'Izabrane clanice ne mogu prodavati naoruzanje (ni trecoj strani ni drzavama) niti ga kupovati od drugih drzava.' },
  { value: 'financial_sanctions', label: 'Finansijske sankcije',
    effect: 'Izabrane clanice ne mogu slati niti primati transfere budzeta i kredite izmedju drzava.' }
];

const warEntryOutcomeLabels = {
  joined: 'usla u rat',
  already_active: 'vec je bila na toj strani',
  opposing_side: 'preskocena - ratuje na suprotnoj strani',
  blocked: 'preskocena - pakt o nenapadanju ili zabrana UN',
  war_inactive: 'preskocena - rat je zavrsen'
};

function createEmptyMeasureDraft() {
  return { measureType: '', warId: '', warSide: '', stateIds: [], amountPerState: '', installmentCount: 4 };
}

function resolveMeasureOption(measureType) {
  return unMeasureTypeOptions.find((option) => option.value === measureType) ?? null;
}

function validateMeasureDraft(measure) {
  const { measureType } = measure;
  const label = resolveMeasureOption(measureType)?.label ?? 'Mera';
  if (measure.stateIds.length === 0) return `${label}: izaberi bar jednu clanicu na koju se mera odnosi.`;
  if (measure.stateIds.length > UN_MEASURE_LIMITS.maxStates) return `${label}: najvise ${UN_MEASURE_LIMITS.maxStates} clanica.`;
  if (isUnWarMeasureType(measureType) && !measure.warId) return `${label}: izaberi aktivan rat.`;
  if (measureType === 'war_entry' && !measure.warSide) return `${label}: izaberi stranu na koju clanice ulaze u rat.`;
  if (measureType === 'economic_aid') {
    const amount = Number(measure.amountPerState);
    if (!Number.isFinite(amount) || amount <= 0) return `${label}: iznos po drzavi mora biti pozitivan broj.`;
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
      return `Ekonomska pomoc iz UN trezora: ${formatEur(amountPerState)} po drzavi u ${installmentCount} rata za ${states}.`;
    case 'war_neutrality':
      return `Zabrana ulaska u rat "${warName}": ${states}.`;
    case 'arms_trade_embargo':
      return `Embargo na trgovinu oruzjem: ${states}.`;
    case 'financial_sanctions':
      return `Finansijske sankcije (zabrana transfera budzeta): ${states}.`;
    default:
      return '';
  }
}

function describeMeasureProgress(measure) {
  if (measure.measureType === 'economic_aid') {
    const deferred = measure.deferredTurns > 0 ? `, odlozeno ${measure.deferredTurns} puta zbog trezora` : '';
    return `Isplaceno ${measure.paidInstallments}/${measure.installmentCount} rata (${formatEur(measure.paidAmount)})${deferred}.`;
  }
  if (measure.measureType === 'war_entry' && Array.isArray(measure.result)) {
    return measure.result.map((entry) => `${entry.stateName}: ${warEntryOutcomeLabels[entry.outcome] ?? entry.outcome}`).join('; ');
  }
  if (isUnWarMeasureType(measure.measureType) && measure.warStatus !== 'active') return 'Rat je zavrsen; mera vise ne vazi.';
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
