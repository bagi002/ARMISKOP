import { RELATION_DELTAS } from '../../../shared/diplomacy/relationPolicy.js';
import { expandsRights } from '../../../shared/confederation/rightsExpansionPolicy.js';
import { compareMemberDemand } from './confederationDeskUi.js';
import { buildCounterTerms, isPercentValid, readCounter } from './demandCounterUi.js';

// Zajednička odluka o zahtjevima republika (REQ-SW-1410): redovi uporedne tabele, nacrt odgovora i ukupna posljedica.
// draft: { [decisionId]: { answer: '' | 'confirm' | 'counter' | 'reject' | 'defer', percent, ...izmijenjena polja kontraponude } }.
const ANSWER_LABELS = Object.freeze({
  '': 'Ostavi otvoreno', confirm: 'Prihvati', counter: 'Kontraponuda', reject: 'Odbij', defer: 'Čekaj sljedeći potez'
});
const numberOrNull = (value) => (value === null || value === undefined ? null : Number(value));

function demandRow(decision, details) {
  const payload = decision.payload ?? {};
  const rights = details?.rights ?? null;
  const requested = numberOrNull(payload.contributionPercent);
  const current = numberOrNull(rights?.contributionPercent ?? payload.currentContributionPercent);
  const changes = compareMemberDemand(rights ?? {}, { ...payload, contributionPercent: null })
    .filter((row) => !rights || row.current !== row.requested);
  return {
    id: Number(decision.id), memberId: Number(payload.memberId), name: payload.memberName ?? `Republika #${payload.memberId}`, current, requested,
    terms: buildCounterTerms(payload, rights),
    rights: changes.map((row) => `${row.label}: ${row.requested}`),
    relation: details?.relation ?? null, grossIncome: details?.grossIncome ?? null, expiresTurn: decision.expiresTurn
  };
}

// Većina je zahtjev koji ponavlja najviše republika; bez ponavljanja nema od čega da se razlikuje.
function markDifferences(rows) {
  const signature = (row) => JSON.stringify([row.requested, row.rights]);
  const counts = new Map();
  for (const row of rows) counts.set(signature(row), (counts.get(signature(row)) ?? 0) + 1);
  const [common, count] = [...counts].sort((left, right) => right[1] - left[1])[0] ?? [null, 0];
  return rows.map((row) => ({ ...row, isDifferent: count > 1 && signature(row) !== common }));
}

function buildDemandRows(decisions, demands = []) {
  const details = new Map(demands.map((entry) => [Number(entry.decisionId), entry]));
  return markDifferences(decisions.map((decision) => demandRow(decision, details.get(Number(decision.id)))));
}

function describeJointTitle(rows) {
  const [first] = rows;
  const isSame = first?.requested !== null && rows.every((row) => row.requested === first.requested);
  return isSame ? `Republike traže doprinos ${first.requested}%` : `Zahtjevi republika: ${rows.length}`;
}

const counterError = (row, entry) => (entry?.answer === 'counter' ? readCounter(row.terms, entry).error : '');
const isAnswerReady = (row, entry) => Boolean(entry?.answer) && !counterError(row, entry);

// Doprinos poslije odgovora; null kad se ne mijenja ili nije poznat.
function resolvePercent(row, answer, percent) {
  if (answer === 'confirm') return row.requested;
  return answer === 'counter' && isPercentValid(percent) ? Number(percent) : null;
}

function incomeChange(row, answer, percent) {
  const next = resolvePercent(row, answer, percent);
  return next === null || row.current === null || row.grossIncome === null ? 0 : (row.grossIncome * (next - row.current)) / 100;
}

// Isto pravilo kao na serveru: ustupak popravlja odnos samo kad daje pravo ili smanjuje doprinos.
function relationChange(row, answer, entry = {}) {
  if (answer === 'reject') return RELATION_DELTAS.rightsDemandRejected;
  if (answer !== 'confirm' && answer !== 'counter') return 0;
  const next = resolvePercent(row, answer, entry.percent);
  const rules = answer === 'counter' ? readCounter(row.terms, entry).extras?.rules : row.terms.asked;
  const current = row.terms.rights;
  const givesRights = Boolean(rules) && (!current || expandsRights(current, { ...current, ...rules }));
  return givesRights || (next !== null && (row.current === null || next < row.current)) ? RELATION_DELTAS.rightsDemandAccepted : 0;
}

function summarizeAnswers(rows, draft) {
  const answered = rows.filter((row) => draft[row.id]?.answer);
  return {
    ready: answered.filter((row) => isAnswerReady(row, draft[row.id])).length,
    invalid: answered.filter((row) => !isAnswerReady(row, draft[row.id])).length,
    open: rows.length - answered.length,
    unhappy: answered.filter((row) => draft[row.id].answer === 'reject').length,
    income: answered.reduce((sum, row) => sum + incomeChange(row, draft[row.id].answer, draft[row.id].percent), 0)
  };
}

function buildAnswerPayload(rows, draft) {
  return rows.filter((row) => isAnswerReady(row, draft[row.id])).map((row) => {
    const { answer } = draft[row.id];
    return answer === 'counter'
      ? { decisionId: row.id, answer: 'confirm', ...readCounter(row.terms, draft[row.id]).extras }
      : { decisionId: row.id, answer };
  });
}

const answerOptions = () => Object.entries(ANSWER_LABELS);

export { ANSWER_LABELS, answerOptions, buildAnswerPayload, buildDemandRows, counterError, describeJointTitle, incomeChange, isAnswerReady, relationChange, summarizeAnswers };
