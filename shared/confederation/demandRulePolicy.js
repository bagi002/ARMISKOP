// Trajno pravilo za zahtjeve republika (REQ-SW-1444, Issue #899). Pokriva samo traženi doprinos: zahtjev za pravima,
// nezavisnost, rat, mir i pristup konfederaciji uvijek stižu igraču.
const ABOVE_ANSWERS = Object.freeze({ confirm: 'prihvati', ask: 'pitaj me' });
const BELOW_ANSWERS = Object.freeze({ reject: 'odbij', counter: 'ponudi granicu', ask: 'pitaj me' });
const ASK = Object.freeze({ answer: 'ask', contributionPercent: null });

function normalizeDemandRule(input = {}) {
  const thresholdPercent = Number(input.thresholdPercent);
  if (input.thresholdPercent === '' || input.thresholdPercent === null || !Number.isInteger(thresholdPercent) || thresholdPercent < 0 || thresholdPercent > 100) {
    return { rule: null, error: 'Granica doprinosa mora biti cijeli broj od 0 do 100.' };
  }
  if (!Object.hasOwn(ABOVE_ANSWERS, input.above) || !Object.hasOwn(BELOW_ANSWERS, input.below)) {
    return { rule: null, error: 'Izaberi odgovor iznad i ispod granice.' };
  }
  if (input.above === 'ask' && input.below === 'ask') return { rule: null, error: 'Pravilo mora da odgovori bar na jedan slučaj.' };
  return { rule: { thresholdPercent, above: input.above, below: input.below, asksWhenCold: input.asksWhenCold !== false }, error: null };
}

// Posebno pravilo republike ima prednost nad opštim; ugašeno se ne računa.
function selectDemandRule(rules, memberId) {
  const active = rules.filter((rule) => rule.isActive);
  return active.find((rule) => rule.memberId === Number(memberId)) ?? active.find((rule) => rule.memberId === null) ?? null;
}

function resolveDemandByRule(rule, { requestedPercent = null, currentPercent = null, hasRights = false, relation = 0 }) {
  if (!rule || hasRights || requestedPercent === null) return ASK;
  if (rule.asksWhenCold && Number(relation) < 0) return ASK;
  const answer = Number(requestedPercent) >= rule.thresholdPercent ? rule.above : rule.below;
  if (answer === 'confirm') return { answer, contributionPercent: Number(requestedPercent) };
  if (answer === 'reject') return { answer, contributionPercent: null };
  // Granica koja ne smanjuje sadašnji doprinos nije ustupak, pa o njoj odlučuje igrač.
  if (answer === 'counter' && currentPercent !== null && rule.thresholdPercent < Number(currentPercent)) return { answer, contributionPercent: rule.thresholdPercent };
  return ASK;
}

function describeDemandRule(rule) {
  const text = [
    `Doprinos ${rule.thresholdPercent}% ili više: ${ABOVE_ANSWERS[rule.above]}`,
    `ispod ${rule.thresholdPercent}%: ${rule.below === 'counter' ? `ponudi ${rule.thresholdPercent}%` : BELOW_ANSWERS[rule.below]}`
  ].join('; ');
  return rule.asksWhenCold ? `${text}. Pitaj me kad je odnos ispod 0.` : `${text}.`;
}

export { ABOVE_ANSWERS, BELOW_ANSWERS, describeDemandRule, normalizeDemandRule, resolveDemandByRule, selectDemandRule };
