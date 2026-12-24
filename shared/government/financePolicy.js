// Odluke ministra finansija (REQ-SW-425..429): ciste funkcije nad stanjem kasa, obaveza i dugova.
const CREDIT_INTEREST_MIN = 3;
const CREDIT_INTEREST_MAX = 25;
const AMOUNT_STEP = 1000;

function roundUp(value) {
  return Math.ceil(Math.max(0, value) / AMOUNT_STEP) * AMOUNT_STEP;
}

function roundDown(value) {
  return Math.floor(Math.max(0, value) / AMOUNT_STEP) * AMOUNT_STEP;
}

// series: [{ turn, amount }] redovnih prihoda po potezu (rastuci potez). Prosjek + tezina x nagib do sledeceg poteza.
function forecastByTrend(series, params) {
  const points = series.slice(-params.lookbackTurns);
  if (!points.length) return null;
  const meanX = points.reduce((sum, point) => sum + point.turn, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.amount, 0) / points.length;
  const varX = points.reduce((sum, point) => sum + (point.turn - meanX) ** 2, 0);
  const slope = varX > 0 ? points.reduce((sum, point) => sum + (point.turn - meanX) * (point.amount - meanY), 0) / varX : 0;
  const nextTurn = points[points.length - 1].turn + 1;
  const trend = (params.trendWeightPercent / 100) * slope * (nextTurn - meanX);
  return { average: meanY, slope, forecast: Math.max(0, meanY + trend), turns: points.length };
}

// Kamata koju trazi zajmodavac: 3% pri odnosu +100 do 25% pri odnosu -100.
function resolveCreditInterest(relation) {
  const value = Math.max(-100, Math.min(100, Number(relation) || 0));
  return Math.round((CREDIT_INTEREST_MIN + (CREDIT_INTEREST_MAX - CREDIT_INTEREST_MIN) * (100 - value) / 200) * 10) / 10;
}

// Manjak kasa za turns poteza: obaveze - (stanje + priliv), zbir po kasama koje ne pokrivaju obaveze.
function resolveShortfall({ balances, mandatoryNext, incoming }, turns) {
  return Object.keys(balances).reduce((sum, key) => {
    const need = Math.max(0, mandatoryNext[key] ?? 0) * turns;
    const have = balances[key] + Math.max(0, incoming[key] ?? 0) * turns;
    return sum + Math.max(0, need - have);
  }, 0);
}

function resolveSurplus(balance, mandatory, turns) {
  return Math.max(0, balance - Math.max(0, mandatory) * turns);
}

// Hitni prenos: kasa koja sa prilivom ne pokriva obaveze sledeceg poteza dobija manjak od kase sa najvecim viskom.
function planPotTransfers({ balances, mandatoryNext, incoming, labels }, params) {
  const working = { ...balances };
  const actions = [];
  const notes = [];
  const keys = Object.keys(working);
  const deficit = (key) => Math.max(0, (mandatoryNext[key] ?? 0) - working[key] - Math.max(0, incoming[key] ?? 0));
  keys.filter((key) => deficit(key) > 0).sort((left, right) => deficit(right) - deficit(left)).forEach((key) => {
    const surplusOf = (donor) => Math.min(
      resolveSurplus(working[donor], mandatoryNext[donor] ?? 0, params.donorKeepTurns),
      Math.max(0, working[donor]) * params.maxDonorPercent / 100
    );
    const donor = keys.filter((entry) => entry !== key && deficit(entry) === 0).sort((left, right) => surplusOf(right) - surplusOf(left))[0];
    const amount = donor ? Math.min(deficit(key), surplusOf(donor)) : 0;
    if (amount < 1) {
      notes.push(`${labels[key]}: manjak ${Math.round(deficit(key))} EUR, nijedna kasa nema višak.`);
      return;
    }
    working[donor] -= amount;
    working[key] += amount;
    actions.push({ from: donor, to: key, amount, reason: `${labels[donor]} -> ${labels[key]}: ${Math.round(amount)} EUR (manjak za obaveze sljedećeg poteza)` });
  });
  return { actions, notes };
}

// debts: [{ kind: 'credit' | 'imf', id, remaining, interestPercent, label }]. Jedan dug po potezu.
function pickEarlyRepayment(debts, { balance, mandatory }, params) {
  if (!debts.length) return { pick: null, reason: 'Država nema aktivnih dugova.' };
  if (balance <= Math.max(0, mandatory) * params.surplusTurns || balance <= 0) {
    return { pick: null, reason: `Spoljna kasa (${Math.round(balance)} EUR) nije iznad obaveza za ${params.surplusTurns} poteza.` };
  }
  const affordable = debts
    .filter((debt) => balance - debt.remaining >= Math.max(0, mandatory) * params.keepTurns)
    .sort((left, right) => right.interestPercent - left.interestPercent || left.remaining - right.remaining);
  if (!affordable.length) return { pick: null, reason: 'Nijedan dug se ne može otplatiti a da ostanu obaveze.' };
  return { pick: affordable[0], reason: null };
}

// Iznos kredita: manjak zaokruzen navise, najvise maxIncomeTurns poteza priliva i uz granicu rata u % priliva.
function resolveBorrowAmount({ shortfall, expectedIncome, debtService }, params) {
  const byIncome = Math.max(0, expectedIncome) * params.maxIncomeTurns;
  const serviceRoom = Math.max(0, expectedIncome) * params.maxDebtServicePercent / 100 - Math.max(0, debtService);
  const byService = serviceRoom * params.installmentCount / (1 + CREDIT_INTEREST_MAX / 100);
  return roundDown(Math.min(roundUp(shortfall), byIncome, byService));
}

export {
  CREDIT_INTEREST_MAX,
  CREDIT_INTEREST_MIN,
  forecastByTrend,
  pickEarlyRepayment,
  planPotTransfers,
  resolveBorrowAmount,
  resolveCreditInterest,
  resolveShortfall,
  resolveSurplus,
  roundDown
};
