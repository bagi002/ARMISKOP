// Mere UN rezolucija sa parametrima; uz trajna pravila i mandat UN vojske cine odredbe rezolucije.
const UN_MEASURE_TYPES = Object.freeze([
  'war_entry',
  'economic_aid',
  'war_neutrality',
  'arms_trade_embargo',
  'financial_sanctions'
]);

const UN_WAR_MEASURE_TYPES = Object.freeze(['war_entry', 'war_neutrality']);

// Vrsta rezolucije govori samo o odnosu prema ranijim rezolucijama (REQ-SW-203).
const UN_RESOLUTION_KINDS = Object.freeze(['new', 'amendment', 'repeal']);

const UN_MEASURE_LIMITS = Object.freeze({
  maxStates: 20,
  maxAidAmount: 1e12,
  minInstallments: 1,
  maxInstallments: 40,
  maxMeasures: 8,
  maxSupersededResolutions: 5
});

function isUnMeasureType(value) {
  return UN_MEASURE_TYPES.includes(value);
}

function isUnWarMeasureType(value) {
  return UN_WAR_MEASURE_TYPES.includes(value);
}

// Rata pomoci po primaocu; poslednja rata nosi ostatak da zbir bude tacan iznos.
function resolveAidInstallment(amountPerState, installmentCount, paidInstallments) {
  const total = Number(amountPerState);
  const count = Number(installmentCount);
  const paid = Number(paidInstallments);
  if (!(total > 0) || !(count > 0) || paid >= count) return 0;
  const regular = Math.floor((total / count) * 100) / 100;
  return paid === count - 1 ? Math.round((total - regular * (count - 1)) * 100) / 100 : regular;
}

export {
  UN_MEASURE_LIMITS,
  UN_MEASURE_TYPES,
  UN_RESOLUTION_KINDS,
  UN_WAR_MEASURE_TYPES,
  isUnMeasureType,
  isUnWarMeasureType,
  resolveAidInstallment
};
