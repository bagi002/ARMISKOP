import { formatRoundedCurrency } from './displayNumber';
import { categoryLabelByValue, formatUnLimitLabel, resolveUnMajorityVoteThreshold } from './simulationUnPresentationUi';

// Posljedica rezolucije za jednu državu (REQ-SW-1412): rečenice nastaju iz odredbi i serverskog „sada / poslije“,
// nikad iz slobodnog opisa predlagača. tone: bad = novi teret, good = olakšanje, neutral = ostalo.
const percent = (value) => `${Number(value ?? 0).toLocaleString('sr-RS')}%`;
const categories = (values) => values.map((value) => categoryLabelByValue[value] ?? value).join(', ');
const count = (value) => Math.round(Number(value) || 0).toLocaleString('sr-RS');

function describeTax({ from, to, amountFrom, amountTo }) {
  const verb = to > from ? 'raste' : 'pada';
  return { tone: to > from ? 'bad' : 'good',
    text: `UN taksa ${verb} sa ${percent(from)} na ${percent(to)}: ${formatRoundedCurrency(amountFrom)} → ${formatRoundedCurrency(amountTo)} po potezu` };
}

function describeFine({ from, to }) {
  if (!to) return { tone: 'good', text: `Prestaje kazna od ${formatRoundedCurrency(from)} po potezu` };
  return { tone: to > from ? 'bad' : 'good', text: `Kazna ${from ? `sa ${formatRoundedCurrency(from)} na` : 'od'} ${formatRoundedCurrency(to)} po potezu` };
}

function describeNewLimit(limit) {
  const now = `sada ${count(limit.currentValue)}`;
  return { tone: limit.isViolated ? 'bad' : 'neutral', text: `${formatUnLimitLabel(limit)}: ${now}, ${limit.isViolated ? 'odmah bi bio prekršaj' : 'ispunjeno'}` };
}

function describePolicyLines(impact) {
  if (!impact) return [];
  return [
    impact.tax ? describeTax(impact.tax) : null,
    impact.purchaseBan === true ? { tone: 'bad', text: 'Zabranjena je kupovina naoružanja sa tržišta' } : null,
    impact.purchaseBan === false ? { tone: 'good', text: 'Prestaje zabrana kupovine naoružanja sa tržišta' } : null,
    impact.blockedCategories.length ? { tone: 'bad', text: `Zabranjena kupovina: ${categories(impact.blockedCategories)}` } : null,
    impact.unblockedCategories.length ? { tone: 'good', text: `Ponovo dozvoljena kupovina: ${categories(impact.unblockedCategories)}` } : null,
    ...impact.newLimits.map(describeNewLimit),
    ...impact.endedLimits.map((limit) => ({ tone: 'good', text: `Prestaje obaveza: ${formatUnLimitLabel(limit)}` })),
    impact.fine ? describeFine(impact.fine) : null
  ].filter(Boolean);
}

const MEASURE_TEXT = {
  war_entry: (measure) => ({ tone: 'bad', text: `Odmah ulazimo u rat „${measure.warName}“ na stranu ${measure.warSideName ?? measure.warSide}` }),
  economic_aid: (measure) => ({ tone: 'good', text: `Dobijamo ${formatRoundedCurrency(measure.amountPerState)} pomoći u ${measure.installmentCount} rata` }),
  war_neutrality: (measure) => ({ tone: 'bad', text: `Ne možemo ući u rat „${measure.warName}“` }),
  arms_trade_embargo: () => ({ tone: 'bad', text: 'Ne možemo prodavati oružje ni kupovati ga od država' }),
  financial_sanctions: () => ({ tone: 'bad', text: 'Ne možemo slati ni primati transfere i kredite' })
};
const LASTING = new Set(['war_neutrality', 'arms_trade_embargo', 'financial_sanctions', 'economic_aid']);

const targets = (measure, stateId) => measure.states.some((state) => Number(state.stateId) === Number(stateId));

function describeMeasureLines(resolution, superseded, stateId) {
  const added = (resolution.measures ?? []).filter((measure) => targets(measure, stateId)).map((measure) => MEASURE_TEXT[measure.measureType]?.(measure));
  const ended = superseded.flatMap((target) => target.measures ?? []).filter((measure) => LASTING.has(measure.measureType) && targets(measure, stateId))
    .map((measure) => ({ tone: 'neutral', text: `Prestaje mjera: ${MEASURE_TEXT[measure.measureType](measure).text}` }));
  return [...added, ...ended].filter(Boolean);
}

function describeWorldLines(resolution, superseded) {
  const { warMandate, peacekeepingMission } = resolution;
  return [
    warMandate ? { tone: 'neutral', text: `UN vojske podržavaju stranu ${warMandate.sideName} u ratu „${warMandate.warName}“` } : null,
    peacekeepingMission ? { tone: 'neutral', text: `Možemo slati bataljone u mirovnu misiju ${peacekeepingMission.durationTurns} poteza` } : null,
    ...superseded.filter((target) => target.warMandate).map((target) => ({ tone: 'neutral', text: `Prestaje mandat UN vojske u ratu „${target.warMandate.warName}“` })),
    ...superseded.filter((target) => target.peacekeepingMission).map(() => ({ tone: 'neutral', text: 'Prestaje mirovna misija i bataljoni se vraćaju' }))
  ].filter(Boolean);
}

function describeResolutionImpact(resolution, organization, stateId) {
  const impact = resolution.memberImpacts?.find((entry) => Number(entry.stateId) === Number(stateId));
  const supersededIds = new Set((resolution.supersedes ?? []).map((target) => Number(target.resolutionId)));
  const superseded = (organization.resolutions ?? []).filter(({ id }) => supersededIds.has(Number(id)));
  const loans = (organization.imfLoans ?? []).filter((loan) => Number(loan.resolutionId) === Number(resolution.id) && Number(loan.toStateId) === Number(stateId))
    .map((loan) => ({ tone: 'neutral', text: `Dobijamo MMF kredit ${formatRoundedCurrency(loan.principalAmount)}, kamata ${percent(loan.interestPercent)}, ${loan.installmentCount} rata` }));
  const lines = [...describePolicyLines(impact), ...describeMeasureLines(resolution, superseded, stateId), ...loans, ...describeWorldLines(resolution, superseded)];
  return lines.length ? lines : [{ tone: 'neutral', text: 'Ne mijenja ništa za našu državu' }];
}

// Prijem članice mijenja samo broj glasova potrebnih za svaku narednu odluku.
function describeAdmissionImpact(memberCount) {
  const from = resolveUnMajorityVoteThreshold(memberCount);
  const to = resolveUnMajorityVoteThreshold(memberCount + 1);
  return [{ tone: 'neutral', text: from === to ? `Za usvajanje odluka i dalje treba ${from} glasova ZA` : `Za usvajanje odluka trebaće ${to} glasova ZA umjesto ${from}` }];
}

export { describeAdmissionImpact, describeResolutionImpact };
