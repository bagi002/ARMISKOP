// Glas AI ministra spoljnih poslova o rezoluciji UN (REQ-SW-466): sadrzaj rezolucije (koga pogadja), pa odnos sa
// predlagacem. Neutralna drzava glasa po interesu umjesto da bude uzdrzana.
const AID_MEASURE = 'economic_aid';

function burdenTargets(resolution) {
  const fromMeasures = (resolution.measures ?? []).filter((measure) => measure.measureType !== AID_MEASURE)
    .flatMap((measure) => (measure.states ?? []).map((entry) => Number(entry.stateId)));
  const fromRules = (resolution.rules ?? []).filter((rule) => rule.targetScope !== 'global' && rule.targetStateId)
    .map((rule) => Number(rule.targetStateId));
  return new Set([...fromMeasures, ...fromRules, ...(resolution.targetStateIds ?? []).map(Number)]);
}

// world: { stateId, ownStates: Set, allies: Set, enemies: Set }.
function summarizeResolution(resolution, world) {
  const targets = [...burdenTargets(resolution)];
  const globalRules = (resolution.rules ?? []).filter((rule) => rule.targetScope === 'global');
  const globalTax = globalRules.filter((rule) => rule.type === 'un_tax').reduce((sum, rule) => sum + Number(rule.amount ?? 0), 0);
  return {
    isOurs: Number(resolution.proposerStateId) === world.stateId,
    targetsUs: targets.some((id) => world.ownStates.has(id)),
    targetsAlly: targets.some((id) => world.allies.has(id)),
    targetsEnemy: targets.some((id) => world.enemies?.has(id)),
    globalTaxPercent: globalTax,
    globalOther: globalRules.some((rule) => rule.type !== 'un_tax')
  };
}

// summary iz summarizeResolution + proposerRelation i relationToTargets (najlosiji odnos sa pogodjenim drzavama).
function decideResolutionVote(summary, params) {
  const relation = Math.round(summary.proposerRelation ?? 0);
  if (summary.isOurs) return { vote: 'yes', reason: 'nasa rezolucija' };
  if (summary.targetsUs) return { vote: 'no', reason: 'mjera pogadja nas' };
  if (summary.targetsAlly) return { vote: 'no', reason: 'mjera pogadja saveznika' };
  if (summary.targetsEnemy) return { vote: 'yes', reason: 'mjera pogadja drzavu sa kojom smo u ratu' };
  if (relation >= params.resolutionVoteRelation) return { vote: 'yes', reason: `odnos sa predlagacem ${relation}` };
  if (relation <= params.resolutionAgainstRelation) return { vote: 'no', reason: `los odnos sa predlagacem ${relation}` };
  if (summary.globalOther) return { vote: 'no', reason: 'ogranicenje za sve clanice pogadja i nas' };
  if (summary.globalTaxPercent > params.acceptUnTaxPercent) {
    return { vote: 'no', reason: `UN taksa ${summary.globalTaxPercent}% je veca od prihvatljivih ${params.acceptUnTaxPercent}%` };
  }
  if (summary.globalTaxPercent > 0) return { vote: 'yes', reason: `UN taksa ${summary.globalTaxPercent}% je prihvatljiva` };
  return { vote: 'yes', reason: `ne pogadja nas ni saveznike (odnos sa predlagacem ${relation})` };
}

export { decideResolutionVote, summarizeResolution };
