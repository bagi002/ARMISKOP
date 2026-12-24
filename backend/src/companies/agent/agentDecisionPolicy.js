// Agent kompanije kao skup parametrizovanih pravila (REQ-SW-169): bira samo iz opcija koje su izracunala
// pravila, prema korisnosti opcije i parametrima firme; nema jezickog ni neuronskog modela.
function bestByUtility(options) {
  return [...options].sort((left, right) => right.utility - left.utility || left.optionId.localeCompare(right.optionId))[0] ?? null;
}

// Eksperiment na godisnjoj reviziji: preporuceni parametar najslabijeg cilja, korak u preporucenom smeru.
function chooseExperiment(options) {
  const candidate = options.find((option) => option.type === 'START_POLICY_EXPERIMENT' && option.recommended);
  if (!candidate) return null;
  const preferred = candidate.currentValue + Math.sign(candidate.suggestedDirection || 1) * Math.abs(candidate.allowedValues[0] - candidate.currentValue);
  const value = candidate.allowedValues.find((entry) => Math.abs(entry - preferred) < 1e-9) ?? candidate.allowedValues[0];
  return { type: candidate.type, optionId: candidate.optionId, value, reason: `Eksperiment: ${candidate.label} ${candidate.currentValue} -> ${value} (${candidate.reason})` };
}

function summarize(actions, context) {
  const moves = actions.filter((action) => action.type !== 'SET_TARGET_ADJUSTMENT').map((action) => action.reason).filter(Boolean);
  const prefix = context.inCrisis ? 'Kriza: čuvamo novac.' : 'Pravila firme.';
  const priceNote = `Cijene: ${actions.filter((action) => action.type === 'SET_TARGET_ADJUSTMENT').length} proizvoda po signalima tržišta.`;
  return [prefix, priceNote, ...moves.slice(0, 3)].join(' ').slice(0, 400);
}

function decideBoard(options, context) {
  const actions = options
    .filter((option) => option.type === 'SET_TARGET_ADJUSTMENT')
    .map((option) => ({ type: option.type, optionId: option.optionId, value: option.recommended, reason: option.reason }));

  options.filter((option) => option.type === 'STOP_NEW_PRODUCTION' && option.recommended)
    .forEach((option) => actions.push({ type: option.type, optionId: option.optionId, reason: option.reason }));
  const capital = bestByUtility(options.filter((option) => ['START_LINE_INVESTMENT', 'START_PRODUCT_DEVELOPMENT', 'ENTER_CATEGORY']
    .includes(option.type) && option.recommended && option.utility > 0));
  // Linija koja finansira ulazak u kategoriju prodaje se samo kroz taj ulazak (REQ-SW-223).
  const pivotLineIds = new Set((capital?.salvageLines ?? []).map((entry) => entry.lineId));
  options.filter((option) => option.type === 'SELL_LINE' && option.recommended && !pivotLineIds.has(option.lineId))
    .forEach((option) => actions.push({ type: option.type, optionId: option.optionId, reason: option.reason }));

  if (capital) actions.push({ type: capital.type, optionId: capital.optionId, reason: capital.reason });

  const research = bestByUtility(options.filter((option) => option.type === 'ALLOCATE_RESEARCH' && option.recommended && option.utility > 0 && option.amount <= context.researchBudget));
  if (research && !context.inCrisis) actions.push({ type: research.type, optionId: research.optionId, reason: 'istraživanje iz razvojnog fonda' });

  const offer = options.find((option) => option.type === 'SEND_PROACTIVE_OFFER' && option.recommended);
  if (offer) actions.push({ type: offer.type, optionId: offer.optionId, reason: offer.reason });

  const experiment = context.learningEnabled ? chooseExperiment(options) : null;
  if (experiment) actions.push(experiment);

  return { summary: summarize(actions, context), actions };
}

// Pregovor: najbolje rangirane varijante (ocekivana vrednost x procena prihvatanja) i standardna poruka.
function decideNegotiation(rankedPackages, context) {
  const variants = rankedPackages.map((pkg) => ({ packageKey: pkg.key, reason: pkg.autoReason }));
  const message = variants.length > 0
    ? `${context.companyName} nudi ${variants.length === 1 ? 'jednu varijantu' : `${variants.length} varijante`} prema stanju zalihe i kapaciteta.`
    : `${context.companyName} ne može ponuditi ovaj posao: ${context.rejectionReason}`;
  return { variants, message, discount: context.allowedDiscount };
}

export { decideBoard, decideNegotiation };
