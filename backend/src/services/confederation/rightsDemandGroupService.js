import { normalizeMemberRules } from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { RIGHTS_DEMAND_KIND } from '../../../../shared/government/jointDecisions.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { findPendingDecision, listStatePendingDecisions } from '../../repositories/government/pendingDecisionRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { answerPendingDecision, deferPendingDecisionRecord } from '../government/pendingDecisionService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { WarError, conflictError } from '../warErrors.js';

// Zajednicki odgovor na zahtjeve republika (REQ-SW-1410, #887). Svaki odgovor ide postojecim putem jedne odluke i u svojoj
// transakciji, pa neuspjeh jednog ne ponistava ostale, a pravila i posljedice ostaju iste kao kod pojedinacnog odgovora.
const ANSWERS = new Set(['confirm', 'reject', 'defer']);
const MAX_ANSWERS = 100;
// Prava koja kontraponuda smije mijenjati (REQ-SW-1501); stav clanice nije dio pregovora.
const COUNTER_RULES = ['unAllowed', 'armyAllowed', 'armyLimit', 'weaponLimits', 'universityControl', 'foreignAutonomy'];

// Podaci za uporednu tabelu: vazeca prava, odnos i procijenjeni bruto prihod republike (osnovica doprinosa).
async function getRightsDemandsRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const { pending } = await listStatePendingDecisions(stateId);
  const demands = pending.filter((decision) => decision.simulationId === simulationId && decision.kind === RIGHTS_DEMAND_KIND);
  if (!demands.length) return { demands: [] };
  const relations = await listRelationRows(simulationId);
  const { incomes } = await loadStateTurnIncomes(simulationId);
  const relationOf = (memberId) => Number(relations.find((row) => (row.stateAId === stateId && row.stateBId === memberId)
    || (row.stateBId === stateId && row.stateAId === memberId))?.value ?? 0);
  return {
    demands: await Promise.all(demands.map(async (decision) => {
      const memberId = Number(decision.payload.memberId);
      return {
        decisionId: decision.id,
        memberId,
        rights: await findMemberRules(simulationId, memberId),
        relation: Math.round(relationOf(memberId)),
        grossIncome: Number(incomes.get(memberId)?.grossIncome ?? 0)
      };
    }))
  };
}

function readCounterRules(raw) {
  if (raw === undefined || raw === null) return null;
  const { error } = Array.isArray(raw) ? { error: 'Pravila članice su neispravna.' } : normalizeMemberRules(raw);
  if (error) throw conflictError(error, 'confederation_rules_invalid');
  const rules = Object.fromEntries(COUNTER_RULES.filter((key) => raw[key] !== undefined).map((key) => [key, raw[key]]));
  return Object.keys(rules).length ? rules : null;
}

function normalizeAnswers(payload) {
  const entries = Array.isArray(payload?.answers) ? payload.answers : [];
  if (!entries.length || entries.length > MAX_ANSWERS) throw conflictError('Pošalji bar jedan odgovor.', 'rights_demand_answers_empty');
  const byId = new Map();
  for (const entry of entries) {
    const decisionId = parsePositiveInteger(entry?.decisionId, 'ID odluke');
    if (!ANSWERS.has(entry.answer)) throw conflictError('Nepoznat odgovor na zahtjev republike.', 'rights_demand_answer_unknown');
    const percent = entry.contributionPercent ?? null;
    if (percent !== null && (!Number.isInteger(Number(percent)) || percent === '' || Number(percent) < 0 || Number(percent) > 100)) {
      throw conflictError('Doprinos mora biti cijeli broj od 0 do 100.', 'rights_demand_contribution_invalid');
    }
    const rules = readCounterRules(entry.rules);
    if (!byId.has(decisionId)) byId.set(decisionId, { decisionId, answer: entry.answer, contributionPercent: percent === null ? null : Number(percent), rules });
  }
  return [...byId.values()];
}

async function sendAnswer(simulationId, stateId, decision, { answer, contributionPercent, rules }) {
  if (answer === 'defer') return deferPendingDecisionRecord(simulationId, stateId, decision.id);
  // Prihvat salje i trazeni doprinos, isto kao dugme „Prihvati“ na jednoj depesi.
  const contribution = contributionPercent ?? decision.payload.contributionPercent ?? null;
  const extras = answer === 'confirm'
    ? { ...(contribution === null ? {} : { contributionPercent: Number(contribution) }), ...(rules ? { rules } : {}) }
    : {};
  return answerPendingDecision(simulationId, stateId, decision.id, answer, null, extras);
}

async function answerOne(simulationId, stateId, entry) {
  const { decisionId } = entry;
  try {
    const decision = await findPendingDecision(simulationId, decisionId);
    if (!decision || decision.stateId !== stateId || decision.kind !== RIGHTS_DEMAND_KIND) {
      return { decisionId, status: 'failed', isOpen: false, message: 'Zahtjev nije pronađen.' };
    }
    if (decision.status !== PENDING_DECISION_STATUS.PENDING) {
      return { decisionId, status: 'already_answered', isOpen: false, message: 'Na ovaj zahtjev je već odgovoreno.' };
    }
    await sendAnswer(simulationId, stateId, decision, entry);
    const after = await findPendingDecision(simulationId, decisionId);
    const failed = after.status === PENDING_DECISION_STATUS.FAILED;
    return { decisionId, status: failed ? 'failed' : 'answered', isOpen: false, message: after.resultNote ?? null };
  } catch (error) {
    if (!(error instanceof WarError)) console.error(`Odgovor na zahtjev republike #${decisionId} nije izvršen.`, error);
    return { decisionId, status: 'failed', isOpen: true, message: error instanceof WarError ? error.message : 'Odgovor nije sačuvan. Pokušaj ponovo.' };
  }
}

async function answerRightsDemands(simulationIdValue, stateIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const answers = normalizeAnswers(payload);
  // Katanac drzi cijelu grupu, pa ponovljeno slanje vidi vec rijesene odluke.
  return runExclusive(async () => {
    const results = [];
    for (const entry of answers) results.push(await answerOne(simulationId, stateId, entry));
    return { results };
  });
}

export { answerRightsDemands, getRightsDemandsRecord };
