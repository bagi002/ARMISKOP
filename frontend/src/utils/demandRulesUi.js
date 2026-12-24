import { countLabel } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { normalizeDemandRule } from '../../../shared/confederation/demandRulePolicy.js';

// Nacrt trajnog pravila (REQ-SW-1444). memberIds: null znači sve republike.
const EMPTY_DRAFT = Object.freeze({ thresholdPercent: '90', above: 'confirm', below: 'reject', asksWhenCold: true, memberIds: null });
const clampPercent = (value) => String(Math.max(0, Math.min(100, value)));

// Pravilo iz odluke ponavlja odgovor koji je igrač izabrao: odbijeni doprinos ostaje ispod granice, a prihvaćeni na njoj.
// answers: [{ memberId, requested, answer: '' | confirm | counter | reject | defer, percent }]
function draftFromAnswers(answers) {
  const known = answers.filter((entry) => entry.requested !== null && entry.requested !== undefined);
  const decided = known.filter((entry) => ['confirm', 'counter', 'reject'].includes(entry.answer));
  const isSame = decided.length > 0 && decided.every(({ answer }) => answer === decided[0].answer);
  const basis = isSame ? decided : known;
  if (!basis.length) return { ...EMPTY_DRAFT };
  const answer = isSame ? decided[0].answer : 'reject';
  const memberIds = isSame && decided.length < answers.length ? decided.map(({ memberId }) => Number(memberId)) : null;
  const requested = basis.map((entry) => Number(entry.requested));
  if (answer === 'confirm') return { ...EMPTY_DRAFT, below: 'ask', memberIds, thresholdPercent: clampPercent(Math.min(...requested)) };
  if (answer === 'counter') return { ...EMPTY_DRAFT, below: 'counter', memberIds, thresholdPercent: clampPercent(Math.max(...basis.map(({ percent }) => Number(percent) || 0))) };
  return { ...EMPTY_DRAFT, memberIds, thresholdPercent: clampPercent(Math.max(...requested) + 1) };
}

// Poruka se piše čim nacrt ne može da se sačuva, istim pravilima kao na serveru.
function validateRuleDraft(draft) {
  if (draft.memberIds !== null && !draft.memberIds.length) return 'Izaberi bar jednu republiku.';
  return normalizeDemandRule(draft).error;
}

const toRulePayload = (draft) => ({ ...normalizeDemandRule(draft).rule, memberIds: draft.memberIds });

const REPORT_TEXT = Object.freeze({
  reject: { title: 'Pravilo je odbilo', order: 0 }, counter: { title: 'Pravilo je ponudilo', order: 1 },
  confirm: { title: 'Pravilo je prihvatilo', order: 2 }, failed: { title: 'Pravilo nije sprovedeno za', order: 3 }
});
const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0');

function describeRelation(rows) {
  const deltas = [...new Set(rows.map((row) => Math.round(row.relationDelta)))];
  if (deltas.length > 1) return `Odnos od ${signed(Math.min(...deltas))} do ${signed(Math.max(...deltas))}`;
  if (deltas[0] === 0) return 'Odnos bez promjene';
  return `Odnos ${signed(deltas[0])}${rows.length > 1 ? ' sa svakom' : ''}`;
}

// Red izvještaja poteza po vrsti odgovora: koliko zahtjeva, čijih i s kojom posljedicom.
function buildRuleReportRows(answers) {
  const groups = new Map();
  for (const entry of answers) {
    const key = entry.answer === 'counter' ? `counter:${entry.contributionPercent}` : entry.answer;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups].sort(([, left], [, right]) => REPORT_TEXT[left[0].answer].order - REPORT_TEXT[right[0].answer].order).map(([key, rows]) => {
    const [{ answer, contributionPercent }] = rows;
    const count = countLabel(rows.length, ['zahtjev', 'zahtjeva', 'zahtjeva']);
    return {
      key, title: `${REPORT_TEXT[answer].title} ${answer === 'counter' ? `doprinos ${contributionPercent}% na ` : ''}${count}`,
      detail: `${rows.map((row) => row.memberName).join(', ')}. ${describeRelation(rows)}.`
    };
  });
}

export { EMPTY_DRAFT, buildRuleReportRows, draftFromAnswers, toRulePayload, validateRuleDraft };
