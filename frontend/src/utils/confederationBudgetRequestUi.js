import {
  BUDGET_COMPLIANCE, MAX_RECOMMENDATION_NOTE, POT_NAMES, REQUEST_POTS, describeFactors,
  describeForeignAutonomy, describeUniversityControl
} from '../../../shared/confederation/index.js';
import { BUDGET_KEYS, validateBudgetShares } from '../../../shared/economy/stateBudgetPolicy.js';

// Prikaz budzetskih preporuka KF republikama na Ekonomiji KF i republike (REQ-SW-878, REQ-SW-880, REQ-SW-1344).
const POT_OPTIONS = Object.freeze([
  { key: 'infrastructure', label: 'Infrastruktura' },
  { key: 'industry', label: 'Fabrike' },
  { key: 'education', label: 'Obrazovanje i univerziteti' }
]);

const POT_DISPLAY = Object.freeze([
  { key: 'military', label: 'Vojska', short: 'Vojska', tone: 'vojska' },
  { key: 'education', label: 'Obrazovanje', short: 'Obrazovanje', tone: 'obrazovanje' },
  { key: 'industry', label: 'Industrija (fabrike)', short: 'Fabrike', tone: 'industrija' },
  { key: 'infrastructure', label: 'Infrastruktura', short: 'Infra', tone: 'infrastruktura' },
  { key: 'foreign', label: 'Spoljne obaveze', short: 'Spoljne', tone: 'spoljne' }
]);

// Stari zahtjevi (prije #351) mogu imati odgovor; nove preporuke su uvijek samo poslate.
const STATUS_LABELS = Object.freeze({
  pending: { label: 'Poslata', tone: 'blue' },
  confirmed: { label: 'Poslata', tone: 'blue' },
  rejected: { label: 'Poslata (stari zahtjev odbijen)', tone: 'neutral' },
  expired: { label: 'Poslata (stari zahtjev istekao)', tone: 'neutral' },
  failed: { label: 'Nije poslata', tone: 'neutral' }
});

const COMPLIANCE_LABELS = Object.freeze({
  fulfilled: { label: 'Slijedi', tone: 'green' },
  partial: { label: 'Djelimično', tone: 'gold' },
  unfulfilled: { label: 'Ne slijedi', tone: 'red' },
  void: { label: 'Zamijenjena', tone: 'neutral' }
});

function describeStatus(request) {
  return STATUS_LABELS[request?.status] ?? { label: 'Nema preporuke', tone: 'neutral' };
}

function describeCompliance(request) {
  if (!request) return { label: '—', tone: 'neutral', hint: '' };
  const result = request.compliance;
  if (result?.result && COMPLIANCE_LABELS[result.result]) {
    const shares = result.baseline === undefined ? '' : `${result.baseline}% → ${result.current}% (preporuka ${result.target}%)`;
    return { ...COMPLIANCE_LABELS[result.result], hint: shares };
  }
  if (request.status === 'confirmed' && request.checkTurn !== null) {
    return { label: `Provjera u potezu ${request.checkTurn}`, tone: 'blue', hint: '' };
  }
  return { label: '—', tone: 'neutral', hint: '' };
}

function describePots(pots) {
  return (pots ?? []).map((pot) => POT_OPTIONS.find((option) => option.key === pot)?.label ?? pot).join(', ');
}

function describeRequestFactors(request) {
  return request?.factors ? describeFactors(request.factors) : '';
}

function describeShares(shares) {
  return POT_OPTIONS.map((option) => `${option.label.split(' ')[0]} ${Number(shares?.[option.key] ?? 0)}%`).join(' · ');
}

function buildPotDrafts(members) {
  return Object.fromEntries((members ?? []).map((member) => [member.stateId, [...(member.recommendedPots ?? [])]]));
}

// Pocetni nacrt ocekivanih procenata po svih 5 kasa: posljednja preporuka ili trenutni procenti republike.
function memberSharesFromLatest(member) {
  if (member?.latest?.rows?.length === BUDGET_KEYS.length) {
    const fromLatest = Object.fromEntries(member.latest.rows.map((row) => [row.key, Number(row.recommended) || 0]));
    if (!validateBudgetShares(fromLatest).error) return fromLatest;
  }
  return Object.fromEntries(BUDGET_KEYS.map((key) => [key, Math.round(Number(member?.shares?.[key]) || 0)]));
}

function buildShareDrafts(members) {
  return Object.fromEntries((members ?? []).map((member) => [member.stateId, memberSharesFromLatest(member)]));
}

function buildNoteDrafts(members) {
  return Object.fromEntries((members ?? []).map((member) => [member.stateId, member?.latest?.note ?? '']));
}

function validateTargetDraft(draft) {
  const total = BUDGET_KEYS.reduce((sum, key) => sum + (Number(draft?.[key]) || 0), 0);
  const checked = validateBudgetShares(draft);
  return { valid: !checked.error, total, error: checked.error ?? '', shares: checked.shares ?? null };
}

function togglePot(selected, pot) {
  const next = selected.includes(pot) ? selected.filter((entry) => entry !== pot) : [...selected, pot];
  return REQUEST_POTS.filter((entry) => next.includes(entry));
}

// Podjela clanica na spremne i preskocene pri slanju istovjetne preporuke svima (REQ-SW-1346, Issue #856).
function summarizeBulkRecipients(members) {
  const list = members ?? [];
  const eligible = list.filter((member) => !member.blockedReason);
  const skipped = list.filter((member) => Boolean(member.blockedReason));
  return { eligible, skipped };
}

const EQUAL_BULK_SHARES = Object.freeze({ military: 20, education: 20, industry: 20, infrastructure: 20, foreign: 20 });

// Sazetak kratke oznake razloga blokade za chipove i listu clanica.
function shortBlockedLabel(member) {
  if (!member?.blockedReason) return 'Spremna';
  if (/ve[cć] dobila/i.test(member.blockedReason)) return 'Poslata ovaj potez';
  if (/85%/.test(member.blockedReason)) return 'Doprinos ≥85%';
  return 'Blokirana';
}

// Sazetak resora koje republika trenutno vodi po pravilima KF (REQ-SW-1344).
function describeMemberResors(member) {
  const rules = member?.rules;
  if (!rules) return [];
  const uni = describeUniversityControl(rules.universityControl);
  const foreign = describeForeignAutonomy(rules.foreignAutonomy);
  const armyLabel = rules.armyAllowed
    ? (rules.armyLimit ? `Vojska: do ${Number(rules.armyLimit).toLocaleString('de-DE')}` : 'Vojska: dozvoljena')
    : 'Vojska: zabranjena';
  return [
    { key: 'university', label: `Univerziteti: ${uni.label}`, tone: uni.tone ?? 'neutral' },
    { key: 'foreign', label: `Spoljni: ${foreign.label}`, tone: foreign.tone ?? 'neutral' },
    { key: 'army', label: armyLabel, tone: rules.armyAllowed ? 'neutral' : 'gold' },
    { key: 'un', label: rules.unAllowed ? 'UN: dozvoljeno' : 'UN: zabranjeno', tone: rules.unAllowed ? 'neutral' : 'gold' }
  ];
}

const BUDGET_REQUEST_RULES_NOTE = 'Preporuka obavještava republiku koliko KF smanjuje svoja ulaganja, koje civilne kase '
  + 'očekuje da republika vodi, željenu raspodjelu po svih 5 kasa i opcionalnu pismenu smjernicu. Republika je ne prihvata '
  + 'niti odbija i nema posljedica na odnos. Vlada republike je uvažava dok važi. Poslije jednog ciklusa KF bilježi '
  + `da li republika slijedi preporuku (rast bar ${BUDGET_COMPLIANCE.raisePerPot} poen po kasi ili preporučeni nivo).`;

function describeKfCutChips(kfCuts) {
  return (kfCuts?.cuts ?? []).map((cut) => {
    const name = POT_NAMES[cut.pot] ?? cut.pot;
    return { key: cut.pot, label: `${name.charAt(0).toUpperCase()}${name.slice(1)} −${cut.percent}%` };
  });
}

function formatShareDelta(delta) {
  if (!delta) return '—';
  return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}

function describeRecommendationChanges(rows) {
  const changed = (rows ?? []).filter((row) => row.delta !== 0);
  return changed.length ? changed.map((row) => `${row.name} ${row.current}→${row.recommended}%`).join(', ') : 'bez promjene raspodjele';
}

export {
  BUDGET_REQUEST_RULES_NOTE, EQUAL_BULK_SHARES, MAX_RECOMMENDATION_NOTE, POT_DISPLAY, POT_OPTIONS,
  buildNoteDrafts, buildPotDrafts, buildShareDrafts, describeCompliance, describeKfCutChips,
  describeMemberResors, describePots, describeRecommendationChanges, describeRequestFactors,
  describeShares, describeStatus, formatShareDelta, memberSharesFromLatest, shortBlockedLabel,
  summarizeBulkRecipients, togglePot, validateTargetDraft
};
