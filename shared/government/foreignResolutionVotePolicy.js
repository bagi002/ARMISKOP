// Glas AI ministra spoljnih poslova o rezoluciji UN (REQ-SW-466, REQ-SW-519, REQ-SW-565):
// prvo sadrzaj (mjere, mandat, pomoc, mirovna misija, IMF), pa odnos sa predlagacem.
// Prazna/niska-interes rezolucija → uzdrzan umjesto automatskog "za".
import { findUnWarRuleBreach, isDefensiveMission } from '../un/warMandateRules.js';

const AID_MEASURE = 'economic_aid';
const WAR_SIDE_MEASURE = 'war_entry';

function burdenTargets(resolution) {
  const fromMeasures = (resolution.measures ?? []).filter((measure) => measure.measureType !== AID_MEASURE)
    .flatMap((measure) => (measure.states ?? []).map((entry) => Number(entry.stateId)));
  const fromRules = (resolution.rules ?? []).filter((rule) => rule.targetScope !== 'global' && rule.targetStateId)
    .map((rule) => Number(rule.targetStateId));
  return new Set([...fromMeasures, ...fromRules, ...(resolution.targetStateIds ?? []).map(Number)]);
}

// Drzave na strani protiv koje ide mandat UN vojske ili obaveza ulaska u rat. wars: [{ warId, sides: { A, B } }].
function opposedStates(resolution, wars) {
  const picks = (resolution.measures ?? []).filter((measure) => measure.measureType === WAR_SIDE_MEASURE && measure.warSide)
    .map((measure) => ({ warId: measure.warId, side: measure.warSide }));
  if (resolution.warMandate?.side) picks.push({ warId: resolution.warMandate.warId, side: resolution.warMandate.side });
  return new Set(picks.flatMap(({ warId, side }) => {
    const war = wars.find((entry) => Number(entry.warId) === Number(warId));
    return war ? war.sides[side === 'A' ? 'B' : 'A'] ?? [] : [];
  }).map(Number));
}

// Da li rezolucija ukida mandat koji krsi pravila UN-a, a ne podrzava nas ni saveznika (REQ-SW-782).
function endsRuleBreach(resolution, world, un) {
  const targets = new Set((resolution.supersedes ?? []).map((entry) => Number(entry.resolutionId)));
  return (un.resolutions ?? []).some((entry) => {
    if (!targets.has(Number(entry.id)) || !findUnWarRuleBreach(entry, un.wars)) return false;
    const war = un.wars.find((item) => Number(item.warId) === Number(entry.warMandate?.warId));
    const supported = war?.sides[entry.warMandate.side] ?? [];
    return !supported.some((id) => world.ownStates.has(Number(id)) || world.allies.has(Number(id)));
  });
}

function aidOf(resolution) {
  const measures = (resolution.measures ?? []).filter((measure) => measure.measureType === AID_MEASURE);
  return {
    recipients: [...new Set(measures.flatMap((measure) => (measure.states ?? []).map((entry) => Number(entry.stateId))))],
    total: measures.reduce((sum, measure) => sum + Number(measure.amountPerState ?? 0) * (measure.states ?? []).length, 0)
  };
}

// Bogatstvo najbogatijeg primaoca prema prosjeku clanica (budzet drzave); null bez podataka.
function resolveWealthRatio(recipients, budgets) {
  if (!budgets?.size || !recipients.length) return null;
  const average = [...budgets.values()].reduce((sum, value) => sum + value, 0) / budgets.size;
  if (!(average > 0)) return null;
  return Math.max(...recipients.map((id) => budgets.get(id) ?? 0)) / average;
}

const extreme = (values, pick) => (values.length ? pick(...values) : null);

function hasImfLoans(resolution) {
  return Array.isArray(resolution.imfLoanIds) && resolution.imfLoanIds.length > 0;
}

// MMF krediti rezolucije: primaoci i ukupna glavnica (REQ-SW-718).
function imfOf(resolution) {
  const loans = resolution.imfLoans ?? [];
  return {
    recipients: [...new Set(loans.map((loan) => Number(loan.toStateId)))],
    total: loans.reduce((sum, loan) => sum + Math.max(0, Number(loan.principalAmount) || 0), 0)
  };
}

// world: { stateId, ownStates, allies, enemies, relationOf }; un: { wars, budgets, treasuryBudget, resolutions }.
function summarizeResolution(resolution, world, un = {}) {
  const has = (set, ids) => ids.some((id) => set?.has(id));
  const relationTo = (id) => Number(world.relationOf?.(world.stateId, id) ?? 0);
  const targets = [...burdenTargets(resolution)];
  const opposed = [...opposedStates(resolution, un.wars ?? [])];
  const aid = aidOf(resolution);
  const neutral = (id) => !world.ownStates.has(id) && !world.allies.has(id) && !world.enemies?.has(id);
  const globalRules = (resolution.rules ?? []).filter((rule) => rule.targetScope === 'global');
  const peacekeeping = Boolean(resolution.peacekeepingMission);
  // Odbrambeni mandat ne napada drugu stranu (REQ-SW-838): dobar odnos sa njom ne obara glas neutralne drzave.
  const defensiveMandate = Boolean(resolution.warMandate?.side) && isDefensiveMission(resolution.warMandate.missionMode)
    && !(resolution.measures?.length) && !(resolution.rules?.length);
  return {
    defensiveMandate,
    unRuleBreach: findUnWarRuleBreach(resolution, un.wars), endsRuleBreach: endsRuleBreach(resolution, world, un),
    isOurs: Number(resolution.proposerStateId) === world.stateId,
    targetsUs: has(world.ownStates, targets), targetsAlly: has(world.allies, targets), targetsEnemy: has(world.enemies, targets),
    opposesUs: has(world.ownStates, opposed), opposesAlly: has(world.allies, opposed), opposesEnemy: has(world.enemies, opposed),
    targetRelation: extreme([...targets, ...(defensiveMandate ? [] : opposed)].filter(neutral).map(relationTo), Math.max),
    aidToUs: has(world.ownStates, aid.recipients), aidToAlly: has(world.allies, aid.recipients), aidToEnemy: has(world.enemies, aid.recipients),
    aidRelation: extreme(aid.recipients.filter(neutral).map(relationTo), Math.max),
    aidTotal: aid.total,
    treasuryBudget: un.treasuryBudget ?? null,
    aidWealthRatio: resolveWealthRatio(aid.recipients, un.budgets),
    globalTaxPercent: globalRules.filter((rule) => rule.type === 'un_tax').reduce((sum, rule) => sum + Number(rule.amount ?? 0), 0),
    globalOther: globalRules.some((rule) => rule.type !== 'un_tax'),
    peacekeeping,
    neutralWarPeacekeeping: Boolean(resolution.peacekeepingMission?.warId)
      && !resolution.warMandate && !(resolution.rules?.length) && !(resolution.measures?.length) && !hasImfLoans(resolution),
    hasImf: hasImfLoans(resolution),
    imfToUs: has(world.ownStates, imfOf(resolution).recipients),
    imfToEnemy: has(world.enemies, imfOf(resolution).recipients),
    imfTotal: imfOf(resolution).total,
    imfToNonMember: Boolean(un.budgets?.size) && imfOf(resolution).recipients.some((id) => !un.budgets.has(id)),
    atWar: Boolean(world.enemies?.size)
  };
}

const money = (value) => `${Math.round(value).toLocaleString('de-DE')} EUR`;

// Interes drzave bez obzira na predlagaca: null kada sadrzaj ne odlucuje.
function decideByContent(summary, params) {
  if (summary.targetsUs) return { vote: 'no', reason: 'mjera pogadja nas' };
  if (summary.opposesUs) return { vote: 'no', reason: 'UN bi stao na stranu naseg protivnika u ratu' };
  if (summary.targetsAlly || summary.opposesAlly) return { vote: 'no', reason: 'mjera pogadja saveznika' };
  if (summary.aidToUs) return { vote: 'yes', reason: 'pomoc nama' };
  if (summary.imfToUs) return { vote: 'yes', reason: 'MMF kredit nama' };
  if (summary.imfToEnemy) return { vote: 'no', reason: 'MMF kredit drzavi sa kojom smo u ratu' };
  if (summary.imfToNonMember) return { vote: 'no', reason: 'MMF kredit dobijaju samo clanice UN' };
  if (summary.hasImf && summary.treasuryBudget !== null && summary.imfTotal > summary.treasuryBudget) {
    return { vote: 'no', reason: `UN trezor (${money(summary.treasuryBudget)}) ne pokriva MMF kredit od ${money(summary.imfTotal)}` };
  }
  if (summary.aidToEnemy) return { vote: 'no', reason: 'pomoc drzavi sa kojom smo u ratu' };
  if (summary.globalOther) return { vote: 'no', reason: 'ogranicenje za sve clanice pogadja i nas' };
  if (summary.globalTaxPercent > params.acceptUnTaxPercent) {
    return { vote: 'no', reason: `UN taksa ${summary.globalTaxPercent}% je veca od prihvatljivih ${params.acceptUnTaxPercent}%` };
  }
  // Cista UN taksa u granici: UN treba prihod, odnos sa predlagacem ne odlucuje (REQ-SW-717).
  if (summary.globalTaxPercent > 0 && isPureTax(summary)) {
    return { vote: 'yes', reason: `UN taksa ${summary.globalTaxPercent}% je prihvatljiva (UN treba prihod)` };
  }
  if (summary.targetsEnemy || summary.opposesEnemy) return { vote: 'yes', reason: 'mjera pogadja drzavu sa kojom smo u ratu' };
  if (summary.targetRelation !== null && summary.targetRelation >= params.resolutionVoteRelation) {
    return { vote: 'no', reason: `mjera pogadja prijateljsku drzavu (odnos ${Math.round(summary.targetRelation)})` };
  }
  // Mirovna misija: u ratu za (stabilizacija), van rata samo ako nije los predlagac (odlucuje kasnije).
  if (summary.peacekeeping && summary.atWar) {
    return { vote: 'yes', reason: 'mirovna misija dok smo u ratu' };
  }
  if (summary.aidTotal <= 0) return null;
  if (summary.aidToAlly || (summary.aidRelation ?? -Infinity) >= params.resolutionVoteRelation) return { vote: 'yes', reason: 'pomoc prijateljskoj drzavi' };
  if (summary.treasuryBudget !== null && summary.aidTotal > summary.treasuryBudget) {
    return { vote: 'no', reason: `UN trezor (${money(summary.treasuryBudget)}) ne pokriva pomoc od ${money(summary.aidTotal)}` };
  }
  if (summary.aidWealthRatio !== null && summary.aidWealthRatio >= params.aidMaxWealthRatio) {
    return { vote: 'no', reason: `primalac je bogatiji od prosjeka clanica (${summary.aidWealthRatio.toFixed(1)}x), pomoc placaju clanice` };
  }
  return null;
}

function isPureTax(summary) {
  return !summary.targetsAlly && !summary.targetsEnemy && !summary.opposesAlly && !summary.opposesEnemy
    && summary.targetRelation === null && summary.aidTotal <= 0 && !summary.peacekeeping && !summary.hasImf;
}

function hasSubstance(summary) {
  return summary.targetsUs || summary.targetsAlly || summary.targetsEnemy
    || summary.opposesUs || summary.opposesAlly || summary.opposesEnemy
    || summary.aidTotal > 0 || summary.globalTaxPercent > 0 || summary.globalOther
    || summary.peacekeeping || summary.hasImf || summary.targetRelation !== null;
}

// summary iz summarizeResolution + proposerRelation.
function decideResolutionVote(summary, params) {
  const relation = Math.round(summary.proposerRelation ?? 0);
  if (summary.unRuleBreach) return { vote: 'no', reason: summary.unRuleBreach };
  if (summary.isOurs) return { vote: 'yes', reason: 'nasa rezolucija' };
  if (summary.endsRuleBreach) return { vote: 'yes', reason: 'ukida mandat koji krsi pravila UN-a' };
  const byContent = decideByContent(summary, { aidMaxWealthRatio: 1, ...params });
  if (byContent) return byContent;
  if (summary.neutralWarPeacekeeping) return { vote: 'yes', reason: 'neutralna mirovna misija za aktivni rat' };
  if (summary.defensiveMandate) return { vote: 'yes', reason: 'odbrambeni mandat UN: zastita civila, bez napada' };
  if (relation >= params.resolutionVoteRelation) return { vote: 'yes', reason: `odnos sa predlagacem ${relation}` };
  if (relation <= params.resolutionAgainstRelation) return { vote: 'no', reason: `los odnos sa predlagacem ${relation}` };
  if (summary.targetRelation !== null && summary.targetRelation !== 0) {
    return summary.targetRelation > 0
      ? { vote: 'no', reason: `mjera pogadja drzavu sa kojom imamo dobar odnos (${Math.round(summary.targetRelation)})` }
      : { vote: 'yes', reason: `mjera pogadja drzavu sa kojom imamo los odnos (${Math.round(summary.targetRelation)})` };
  }
  if (summary.aidTotal > 0) return { vote: 'yes', reason: 'pomoc siromasnijoj drzavi koju UN trezor moze da plati' };
  if (summary.globalTaxPercent > 0) return { vote: 'yes', reason: `UN taksa ${summary.globalTaxPercent}% je prihvatljiva` };
  if (summary.peacekeeping) return { vote: 'yes', reason: 'mirovna misija (nizak trošak, stabilizacija)' };
  if (summary.hasImf) {
    return relation >= 0
      ? { vote: 'yes', reason: 'IMF kredit uz prihvatljiv odnos sa predlagacem' }
      : { vote: 'no', reason: 'IMF kredit uz los odnos sa predlagacem' };
  }
  // Bez sadrzaja i bez jasnog odnosa: uzdrzan umjesto automatskog "za" (REQ-SW-565).
  if (!hasSubstance(summary) && relation > params.resolutionAgainstRelation && relation < params.resolutionVoteRelation) {
    return { vote: 'none', reason: `nizak interes (odnos sa predlagacem ${relation})` };
  }
  return { vote: 'yes', reason: `ne pogadja nas ni saveznike (odnos sa predlagacem ${relation})` };
}

export { decideResolutionVote, summarizeResolution };
