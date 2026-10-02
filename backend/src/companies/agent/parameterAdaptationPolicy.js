// Samostalna korekcija parametara prema ponasanju trzista (REQ-SW-170): proverava se svaki potez; pravilo pomera
// parametar za jedan korak (step iz kataloga) gore ili dole sve dok trziste to opravdava, jedine granice su logicke.
// Posle svake promene parametar miruje SETTLE_TURNS poteza da bi se video efekat; ne dira parametar u eksperimentu ili pauzi.
const SETTLE_TURNS = 2;
const MIN_CLOSED_NEGOTIATIONS = 3;

function canAdjustParameter(row, turn, runningKeys = new Set()) {
  if (!row || runningKeys.has(row.key)) return false;
  if (Number(row.cooldownUntil ?? -1) > Number(turn)) return false;
  return row.source === 'initial' || Number(turn) - Number(row.updatedTurn ?? -99) >= SETTLE_TURNS;
}

// observations: { closed, signed, avgMarginRate, soldOutShare, overstockShare, shareNow, shareBefore, holdingCostShare, paymentProblems }
function resolveParameterAdjustments(observations, parameters) {
  const o = observations;
  const acceptance = o.closed >= MIN_CLOSED_NEGOTIATIONS ? o.signed / o.closed : null;
  const shareFalling = o.shareBefore > 0 && o.shareNow < o.shareBefore * 0.9;
  const percent = (value) => `${Math.round(value * 100)}%`;
  const adjustments = [];
  const add = (key, direction, reason) => {
    if (!adjustments.some((entry) => entry.key === key)) adjustments.push({ key, direction, reason });
  };

  if (acceptance !== null && acceptance < 0.35) add('concessionRate', 1, `kupci prihvataju samo ${percent(acceptance)} ponuda`);
  if (acceptance !== null && acceptance > 0.8) add('concessionRate', -1, `kupci prihvataju ${percent(acceptance)} ponuda`);

  if (acceptance !== null && acceptance > 0.75 && o.avgMarginRate >= parameters.minContractMargin) {
    add('minContractMargin', 1, `visoko prihvatanje (${percent(acceptance)}) uz marzu ${percent(o.avgMarginRate)}`);
  }
  if (acceptance !== null && acceptance < 0.3) add('minContractMargin', -1, `nisko prihvatanje ponuda (${percent(acceptance)})`);

  if (o.soldOutShare >= 0.3 && !shareFalling) add('priceAggressiveness', 1, `traznja veca od ponude (${percent(o.soldOutShare)} proizvoda rasprodato)`);
  if (o.overstockShare >= 0.3 && shareFalling) add('priceAggressiveness', -1, 'visak zalihe i pad udela na trzistu');

  if (o.soldOutShare >= 0.3 && o.holdingCostShare < 0.02) add('stockTargetTurns', 1, 'propustena prodaja zbog rasprodate zalihe');
  if (o.overstockShare >= 0.3) add('stockTargetTurns', -1, `zaliha bez prodaje kod ${percent(o.overstockShare)} proizvoda`);

  if (o.paymentProblems > 0) add('preferredAdvance', 1, `${o.paymentProblems} ugovora u zastoju placanja`);
  // Korak ispod minimalnog avansa nema efekta (ugovor uzima veci od dva), pa ga pravilo ne pravi.
  if (acceptance !== null && acceptance < 0.35 && o.paymentProblems === 0 && !(parameters.preferredAdvance <= parameters.minimumAdvance)) {
    add('preferredAdvance', -1, 'kupci odbijaju a placaju uredno');
  }

  if (o.paymentProblems >= 2) add('minimumAdvance', 1, `${o.paymentProblems} ugovora u zastoju placanja`);
  if (acceptance !== null && acceptance < 0.3 && o.paymentProblems === 0 && parameters.preferredAdvance <= parameters.minimumAdvance) {
    add('minimumAdvance', -1, 'avans je na minimumu, a kupci odbijaju i placaju uredno');
  }

  return adjustments;
}

export { SETTLE_TURNS, canAdjustParameter, resolveParameterAdjustments };
