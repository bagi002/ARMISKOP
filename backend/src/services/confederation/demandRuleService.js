import { normalizeDemandRule, resolveDemandByRule, selectDemandRule } from '../../../../shared/confederation/demandRulePolicy.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { RIGHTS_DEMAND_KIND } from '../../../../shared/government/jointDecisions.js';
import { all } from '../../config/database.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import {
  deleteDemandRule, insertDemandRuleAnswer, listDemandRules, replaceDemandRule, setDemandRuleActive
} from '../../repositories/confederation/demandRuleRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { findPendingDecision, listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError, notFoundError } from '../warErrors.js';

// Trajna pravila za zahtjeve republika (REQ-SW-1444): igrač ih pravi iz same odluke, a potez ih primjenjuje istim putem
// kao ručni odgovor. Zahtjev koji pravilo ne pokriva ostaje otvoren i stiže igraču.

const listMembers = (simulationId, stateId) => all(
  `SELECT s.id, s.name FROM simulation_confederation_members scm INNER JOIN simulation_states s ON s.id = scm.member_state_id
    WHERE scm.simulation_id = ? AND scm.confederation_state_id = ? ORDER BY s.name;`, [simulationId, stateId]);

const parseIds = (simulationIdValue, stateIdValue) => ({
  simulationId: parsePositiveInteger(simulationIdValue, 'ID simulacije'), stateId: parsePositiveInteger(stateIdValue, 'ID države')
});

async function readRecord(simulationId, stateId) {
  return { rules: await listDemandRules(simulationId, stateId), members: await listMembers(simulationId, stateId) };
}

async function getDemandRulesRecord(simulationIdValue, stateIdValue) {
  const { simulationId, stateId } = parseIds(simulationIdValue, stateIdValue);
  return readRecord(simulationId, stateId);
}

// memberIds: null za sve republike, inače spisak; novo pravilo zamjenjuje staro sa istim opsegom.
async function saveDemandRules(simulationIdValue, stateIdValue, payload = {}) {
  const { simulationId, stateId } = parseIds(simulationIdValue, stateIdValue);
  const { rule, error } = normalizeDemandRule(payload);
  if (error) throw conflictError(error, 'demand_rule_invalid');
  const known = new Set((await listMembers(simulationId, stateId)).map(({ id }) => Number(id)));
  if (!known.size) throw conflictError('Pravilo može da ima samo konfederacija sa republikama.', 'demand_rule_no_members');
  const isForAll = payload.memberIds === null || payload.memberIds === undefined;
  const targets = isForAll ? [null] : [...new Set([payload.memberIds].flat().map(Number))];
  if (!targets.length) throw conflictError('Izaberi bar jednu republiku.', 'demand_rule_scope_empty');
  if (!isForAll && targets.some((id) => !known.has(id))) throw conflictError('Izabrana država nije republika ove konfederacije.', 'demand_rule_scope_invalid');
  return runExclusive(async () => {
    const createdTurn = await findSimulationTurnNumber(simulationId);
    await withTransaction(async () => {
      for (const memberId of targets) await replaceDemandRule({ simulationId, stateId, memberId, createdTurn, ...rule });
    });
    return readRecord(simulationId, stateId);
  });
}

async function changeRule(simulationIdValue, stateIdValue, ruleIdValue, change) {
  const { simulationId, stateId } = parseIds(simulationIdValue, stateIdValue);
  const ruleId = parsePositiveInteger(ruleIdValue, 'ID pravila');
  return runExclusive(async () => {
    if (!(await listDemandRules(simulationId, stateId)).some(({ id }) => id === ruleId)) throw notFoundError('Pravilo nije pronađeno.', 'demand_rule_not_found');
    await change(ruleId);
    return readRecord(simulationId, stateId);
  });
}

const toggleDemandRule = (simulationId, stateId, ruleId, isActive) => changeRule(simulationId, stateId, ruleId, (id) => setDemandRuleActive(id, isActive === true));
const removeDemandRule = (simulationId, stateId, ruleId) => changeRule(simulationId, stateId, ruleId, deleteDemandRule);

async function applyRuleToDecision(simulationId, decision, rules, relationOf, turnNumber) {
  const memberId = Number(decision.payload.memberId);
  const current = await findMemberRules(simulationId, memberId);
  const { answer, contributionPercent } = resolveDemandByRule(selectDemandRule(rules, memberId), {
    requestedPercent: decision.payload.contributionPercent ?? null, currentPercent: current?.contributionPercent ?? null,
    hasRights: Boolean(decision.payload.rules), relation: relationOf(decision.stateId, memberId)
  });
  if (answer === 'ask') return;
  await answerPendingDecision(simulationId, decision.stateId, decision.id, answer === 'reject' ? 'reject' : 'confirm', 'Trajno pravilo.',
    contributionPercent === null ? {} : { contributionPercent });
  const { status } = await findPendingDecision(simulationId, decision.id);
  await insertDemandRuleAnswer({
    decisionId: decision.id, simulationId, stateId: decision.stateId, memberName: decision.payload.memberName ?? `Republika #${memberId}`, turnNumber,
    answer: status === PENDING_DECISION_STATUS.FAILED ? 'failed' : answer, contributionPercent
  });
}

// Samo zahtjevi nastali u ovom potezu: onaj koji je igrač ostavio otvoren i dalje čeka njega. Zahtjev republike koju
// vodi drugi igrač i konfederacija koju vodi AI ne idu kroz pravila.
async function applyDemandRules(simulationId) {
  const rules = await listDemandRules(simulationId);
  if (!rules.some(({ isActive }) => isActive)) return;
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const decisions = (await listOpenDecisionsByKind(simulationId, RIGHTS_DEMAND_KIND)).filter(({ createdTurn }) => createdTurn === turnNumber);
  if (!decisions.length) return;
  const aiStates = await listAiControlledStateIds(simulationId);
  const players = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NOT NULL AND absorbed_into_state_id IS NULL;', [simulationId]);
  const played = new Set(players.map(({ id }) => Number(id)));
  const relations = new Map((await listRelationRows(simulationId)).map((row) => [`${row.stateAId}:${row.stateBId}`, row.value]));
  const relationOf = (left, right) => relations.get(`${Math.min(left, right)}:${Math.max(left, right)}`) ?? 0;
  for (const decision of decisions) {
    if (aiStates.has(decision.stateId) || played.has(Number(decision.payload.memberId))) continue;
    try {
      await applyRuleToDecision(simulationId, decision, rules.filter(({ stateId }) => stateId === decision.stateId), relationOf, turnNumber);
    } catch (error) {
      console.error(`Trajno pravilo nije primijenjeno na zahtjev #${decision.id}:`, error);
    }
  }
}

export { applyDemandRules, getDemandRulesRecord, removeDemandRule, saveDemandRules, toggleDemandRule };
