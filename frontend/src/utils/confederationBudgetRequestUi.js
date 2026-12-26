import {
  BUDGET_REQUEST, MAX_RECOMMENDATION_NOTE, POT_NAMES, REQUEST_POTS, describeFactors,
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

function describeStatus(request) {
  return STATUS_LABELS[request?.status] ?? { label: 'Nema preporuke', tone: 'neutral' };
}

const fulfilmentTone = (percent) => (percent >= 67 ? 'good' : percent >= 34 ? 'warn' : 'bad');

// Koliko procenata preporuke republika ispunjava (REQ-SW-1498): dok preporuka vazi, prema sadasnjoj raspodjeli.
function describeFulfilment(request) {
  const value = request?.fulfilment;
  if (!value) {
    if (request?.superseded) return { percent: null, tone: '', label: 'Zamijenjena', note: 'nova preporuka je stigla prije ocjene' };
    return { percent: null, tone: '', label: '—', note: request?.checkTurn ? `ocjena u potezu ${request.checkTurn}` : '' };
  }
  const when = value.final
    ? (value.turn === null ? '' : `ocjena u potezu ${value.turn}`)
    : (value.turn === null ? '' : `konačna ocjena u potezu ${value.turn}`);
  const waiting = value.waiting ? 'republika još nije donijela budžet' : '';
  return {
    percent: value.percent, label: `${value.percent}%`, tone: value.waiting ? 'waiting' : fulfilmentTone(value.percent),
    note: [value.detail, waiting, when].filter(Boolean).join(' · ')
  };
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

// Pocetni nacrt ocekivanih procenata po svih 5 kasa: posljednja preporuka ili trenutni procenti republike.
function memberSharesFromLatest(member) {
  if (member?.latest?.rows?.length === BUDGET_KEYS.length) {
    const fromLatest = Object.fromEntries(member.latest.rows.map((row) => [row.key, Number(row.recommended) || 0]));
    if (!validateBudgetShares(fromLatest).error) return fromLatest;
  }
  return Object.fromEntries(BUDGET_KEYS.map((key) => [key, Math.round(Number(member?.shares?.[key]) || 0)]));
}

const buildMemberDrafts = (members) => Object.fromEntries((members ?? []).map((member) => [member.stateId, {
  shares: memberSharesFromLatest(member), pots: [...(member.recommendedPots ?? [])], note: member.latest?.note ?? ''
}]));

// Republika koja skoro sav prihod daje KF nema svoj budžet koji bi raspoređivala.
const MAX_CONTRIBUTION = Math.round((1 - BUDGET_REQUEST.minMemberDelegated) * 100);
const hasNoOwnBudget = (member) => Number(member?.contributionPercent) > MAX_CONTRIBUTION;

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
  if (!member?.blockedReason) return 'Može';
  return hasNoOwnBudget(member) ? 'Nema svoj budžet' : 'Već poslato ovaj potez';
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
  + 'očekuje da republika vodi, željenu raspodjelu po svih 5 kasa i opcionalnu pismenu smjernicu. Nije obaveza i nema '
  + 'posljedica na odnos. Vlada republike je prati onoliko koliko želi (stav i odnos prema KF) i koliko može (obaveze, rat, '
  + 'kase koje već imaju dovoljno novca), a može je i potpuno preskočiti. Procenat kaže koliki je dio puta od ranije '
  + 'raspodjele do preporuke republika prešla.';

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
  MAX_CONTRIBUTION, buildMemberDrafts, describeFulfilment, describeKfCutChips, hasNoOwnBudget,
  describeMemberResors, describePots, describeRecommendationChanges, describeRequestFactors,
  describeShares, describeStatus, formatShareDelta, memberSharesFromLatest, shortBlockedLabel,
  summarizeBulkRecipients, togglePot
};
