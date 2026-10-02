// Validator odluka agenta (plan 9.7): samo ponudjene opcije, vrednosti u rasponu, limiti po potezu.
const CAPITAL_TYPES = new Set(['START_LINE_INVESTMENT', 'START_PRODUCT_DEVELOPMENT', 'ENTER_CATEGORY']);

function reject(action, reason) {
  return { action, status: 'rejected', reason };
}

function validateValue(option, action) {
  if (option.type === 'SET_TARGET_ADJUSTMENT') {
    const value = Number(action.value);
    if (!Number.isFinite(value) || value < option.min - 1e-9 || value > option.max + 1e-9) {
      return `Korekcija mora biti izmedju ${option.min} i ${option.max}.`;
    }
  }

  if (option.type === 'START_POLICY_EXPERIMENT' && !option.allowedValues.includes(Number(action.value))) {
    return `Eksperiment dozvoljava samo vrijednosti: ${option.allowedValues.join(', ')}.`;
  }

  return null;
}

// output: { actions: [{ type, optionId, value?, reason }] }
function validateBoardDecision(output, options, context) {
  const optionsById = new Map(options.map((option) => [option.optionId, option]));
  const results = [];
  const seen = new Set();
  let capitalUsed = false;
  let researchSpent = 0;
  let experimentStarted = false;

  for (const action of Array.isArray(output?.actions) ? output.actions : []) {
    if (action?.type === 'HOLD') continue;
    const option = optionsById.get(action?.optionId);

    if (!option) { results.push(reject(action, 'Opcija ne postoji u kontekstu sjednice.')); continue; }
    if (option.type !== action.type) { results.push(reject(action, 'Tip akcije ne odgovara opciji.')); continue; }
    if (seen.has(option.optionId)) { results.push(reject(action, 'Opcija je vec izabrana.')); continue; }

    const valueError = validateValue(option, action);
    if (valueError) { results.push(reject(action, valueError)); continue; }

    if (CAPITAL_TYPES.has(option.type)) {
      if (capitalUsed) { results.push(reject(action, 'Najvise jedan novi kapitalni ili razvojni projekat po potezu.')); continue; }
      if (option.affordable === false || Number(option.cashCost ?? option.cost ?? option.investment ?? 0) > context.capitalBudget + 1e-6) {
        results.push(reject(action, 'Projekat prelazi raspolozivi novac firme.'));
        continue;
      }
      capitalUsed = true;
    }

    if (option.type === 'ALLOCATE_RESEARCH') {
      if (researchSpent + option.amount > context.researchBudget + 1e-6) { results.push(reject(action, 'Istrazivanje prelazi budzet razvojnog fonda.')); continue; }
      researchSpent += option.amount;
    }

    if (option.type === 'START_POLICY_EXPERIMENT') {
      if (experimentStarted || context.hasRunningExperiment) { results.push(reject(action, 'Istovremeno moze teci samo jedan eksperiment.')); continue; }
      experimentStarted = true;
    }

    seen.add(option.optionId);
    results.push({ action: { ...action, reason: String(action.reason ?? '').slice(0, 300) }, option, status: 'approved' });
  }

  return { results };
}

export { validateBoardDecision };
