import { pickWarTarget, resolveWarChance, rollWarDecision } from '../../../../shared/government/index.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { loadStateStrategy } from '../../repositories/premier/strategyRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { answerPendingDecision, createPendingDecision } from '../government/pendingDecisionService.js';
import { planJoinWar } from './premierJoinWarService.js';
import { computeTargetTensions } from './warTensionService.js';

// Predlog objave rata (REQ-SW-418, REQ-SW-419): meta sa najvecom napetoscu, ponovljiva sansa, odluka ceka potvrdu
// ili je premijer sam potvrdjuje (autoDeclare, REQ-SW-443); dobrovoljni ulazak u tudji rat (REQ-SW-444).
function percent(value) {
  return `${Math.round(value * 1000) / 10}%`;
}

function describeTension(entry) {
  const parts = entry.tension.parts.map((part) => `${part.label}: ${part.value > 0 ? '+' : ''}${part.value}`);
  return `${entry.targetName}: napetost ${entry.tension.value} (${parts.join(', ')})`;
}

async function planDeclaration(world, params, turnNumber) {
  const open = (await listOpenDecisionsByKind(world.simulationId, 'declare_war')).find((decision) => decision.stateId === world.stateId);
  const strategy = await loadStateStrategy(world.stateId);
  const entries = await computeTargetTensions(world, turnNumber, strategy.profile);
  const target = pickWarTarget(entries);
  const notes = entries.slice(0, 3).map(describeTension);
  if (!target) return { actions: [], skipped: [], notes: ['Nema moguce mete (susjedi su saveznici, neprijatelji ili ih nema).'], entries };
  const chance = resolveWarChance(target.tension.value, params);
  notes.push(`Sansa predloga protiv ${target.targetName}: ${percent(chance)} (prag ${params.minTension}).`);
  if (open) return { actions: [], skipped: [`Predlog rata (${open.summary}) vec ceka potvrdu.`], notes, entries, chance };
  const roll = rollWarDecision(world.simulationId, turnNumber, world.stateId, target.targetId);
  const verb = params.autoDeclare ? 'Objava' : 'Predlog objave';
  const actions = chance > 0 && roll < chance ? [{
    type: 'declare', targetId: target.targetId, targetName: target.targetName,
    reason: `${verb} rata drzavi ${target.targetName} (napetost ${target.tension.value}, sansa ${percent(chance)})`
  }] : [];
  return { actions, skipped: [], notes, entries, chance };
}

async function planPremierWar(world, params, turnNumber) {
  const plan = await planDeclaration(world, params, turnNumber);
  const join = await planJoinWar(world, params);
  if (join.action && !plan.actions.length) plan.actions.push(join.action);
  plan.notes.push(...join.notes);
  return plan;
}

function decisionFor(action, world) {
  if (action.type === 'join') {
    return { kind: 'join_war', payload: { warId: action.warId, side: action.side, friendId: action.friendId, friendName: action.friendName, stateName: world.stateName } };
  }
  return { kind: 'declare_war', payload: { targetId: action.targetId, targetName: action.targetName, stateName: world.stateName } };
}

async function executePremierWar({ simulationId, plan, params, report, turnNumber, world }) {
  for (const action of plan.actions) {
    const { kind, payload } = decisionFor(action, world);
    const decisionId = await withTransaction(() => createPendingDecision({
      simulationId, stateId: world.stateId, post: 'premier', optionKey: 'premier.war', kind, payload, summary: action.reason, visibleTurn: turnNumber
    }));
    if (!params.autoDeclare) {
      report.actions.push({ text: `${action.reason}; ceka potvrdu.` });
      continue;
    }
    const record = await answerPendingDecision(simulationId, world.stateId, decisionId, 'confirm', 'Premijer odlucio bez potvrde GM-a.');
    const resolved = [...(record.recent ?? []), ...(record.pending ?? [])].find((entry) => entry.id === Number(decisionId));
    if (resolved?.status === 'failed') report.skipped.push({ text: `${action.reason}: ${resolved.note ?? 'nije izvrseno'}` });
    else report.actions.push({ text: `${action.reason}; ${resolved?.note ?? 'izvrseno'}` });
  }
}

export { executePremierWar, planPremierWar };
