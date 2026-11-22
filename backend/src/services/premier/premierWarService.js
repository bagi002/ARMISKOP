import { pickWarTarget, resolveWarChance, rollWarDecision } from '../../../../shared/government/index.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { loadStateStrategy } from '../../repositories/premier/strategyRepository.js';
import { clearWarPlan, loadWarPlan, saveWarPlan } from '../../repositories/premier/warPlanRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { answerPendingDecision, createPendingDecision } from '../government/pendingDecisionService.js';
import { isAiControlledState } from '../multiplayer/aiStateControl.js';
import { planJoinWar } from './premierJoinWarService.js';
import { computeTargetTensions } from './warTensionService.js';

// Predlog objave rata (REQ-SW-418, REQ-SW-419): meta sa najvecom napetoscu, ponovljiva sansa, priprema vojske
// zadati broj poteza (REQ-SW-474), pa odluka koja ceka potvrdu ili je premijer sam potvrdjuje (autoDeclare,
// REQ-SW-443); dobrovoljni ulazak u tudji rat (REQ-SW-444).
function percent(value) {
  return `${Math.round(value * 1000) / 10}%`;
}

function describeTension(entry) {
  const parts = entry.tension.parts.map((part) => `${part.label}: ${part.value > 0 ? '+' : ''}${part.value}`);
  return `${entry.targetName}: napetost ${entry.tension.value} (${parts.join(', ')})`;
}

function declareAction(targetId, targetName, params, detail, fromPlan = false) {
  const verb = params.autoDeclare ? 'Objava' : 'Predlog objave';
  return { type: 'declare', targetId, targetName, fromPlan, reason: `${verb} rata drzavi ${targetName} (${detail})` };
}

// Rat u pripremi: otkaz kada meta vise nije moguca ili je napetost pala, objava kada priprema istekne.
function planPrepared(world, params, turnNumber, { warPlan, entries, notes, open }) {
  const entry = entries.find((item) => item.targetId === warPlan.targetId);
  const name = world.stateNames.get(warPlan.targetId) ?? `Drzava ${warPlan.targetId}`;
  if (!entry || entry.tension.value <= params.minTension) {
    const why = entry ? `napetost ${entry.tension.value} nije iznad praga ${params.minTension}` : 'meta vise nije moguca (savez, rat ili bez granice)';
    return { actions: [{ type: 'cancel', targetId: warPlan.targetId, reason: `Priprema rata protiv ${name} otkazana: ${why}` }], skipped: [], notes, entries };
  }
  if (params.prepareTurns > 0 && turnNumber < warPlan.readyTurn) {
    notes.push(`Priprema rata protiv ${name}: vojska se okuplja na granici, objava u potezu ${warPlan.readyTurn}.`);
    return { actions: [], skipped: [], notes, entries, preparing: true };
  }
  if (open) return { actions: [], skipped: [`Predlog rata (${open.summary}) vec ceka potvrdu.`], notes, entries, preparing: true };
  return { actions: [declareAction(warPlan.targetId, name, params, `napetost ${entry.tension.value}, priprema zavrsena`, true)], skipped: [], notes, entries };
}

async function planDeclaration(world, params, turnNumber) {
  const open = (await listOpenDecisionsByKind(world.simulationId, 'declare_war')).find((decision) => decision.stateId === world.stateId);
  const strategy = await loadStateStrategy(world.stateId);
  const entries = await computeTargetTensions(world, turnNumber, strategy.profile);
  const notes = entries.slice(0, 3).map(describeTension);
  const warPlan = await loadWarPlan(world.stateId);
  if (warPlan) return planPrepared(world, params, turnNumber, { warPlan, entries, notes, open });
  const target = pickWarTarget(entries);
  if (!target) return { actions: [], skipped: [], notes: ['Nema moguce mete (susjedi su saveznici, neprijatelji ili ih nema).'], entries };
  const chance = resolveWarChance(target.tension.value, params);
  notes.push(`Sansa predloga protiv ${target.targetName}: ${percent(chance)} (prag ${params.minTension}).`);
  if (open) return { actions: [], skipped: [`Predlog rata (${open.summary}) vec ceka potvrdu.`], notes, entries, chance };
  const roll = rollWarDecision(world.simulationId, turnNumber, world.stateId, target.targetId);
  if (!(chance > 0 && roll < chance)) return { actions: [], skipped: [], notes, entries, chance };
  const detail = `napetost ${target.tension.value}, sansa ${percent(chance)}`;
  if (params.prepareTurns <= 0) return { actions: [declareAction(target.targetId, target.targetName, params, detail)], skipped: [], notes, entries, chance };
  const readyTurn = turnNumber + params.prepareTurns;
  return {
    actions: [{
      type: 'prepare', targetId: target.targetId, targetName: target.targetName, readyTurn,
      reason: `Odluka o ratu protiv ${target.targetName} (${detail}); ministar odbrane priprema vojsku, objava u potezu ${readyTurn}`
    }],
    skipped: [], notes, entries, chance
  };
}

async function planPremierWar(world, params, turnNumber) {
  const plan = await planDeclaration(world, params, turnNumber);
  if (plan.actions.length || plan.preparing) return plan;
  const join = await planJoinWar(world, params);
  if (join.action) plan.actions.push(join.action);
  plan.notes.push(...join.notes);
  return plan;
}

function decisionFor(action, world) {
  if (action.type === 'join') {
    return { kind: 'join_war', payload: { warId: action.warId, side: action.side, friendId: action.friendId, friendName: action.friendName, stateName: world.stateName } };
  }
  return { kind: 'declare_war', payload: { targetId: action.targetId, targetName: action.targetName, stateName: world.stateName } };
}

async function executeDecision({ simulationId, action, params, report, turnNumber, world }) {
  const { kind, payload } = decisionFor(action, world);
  const decisionId = await withTransaction(async () => {
    if (action.fromPlan) await clearWarPlan(world.stateId);
    return createPendingDecision({
      simulationId, stateId: world.stateId, post: 'premier', optionKey: 'premier.war', kind, payload, summary: action.reason, visibleTurn: turnNumber
    });
  });
  // AI drzava u partiji sa igracima nema GM-a koji bi potvrdio: radi kao autoDeclare (REQ-SW-574, N2).
  const aiState = await isAiControlledState(simulationId, world.stateId);
  if (!params.autoDeclare && !aiState) {
    report.actions.push({ text: `${action.reason}; ceka potvrdu.` });
    return;
  }
  const note = aiState ? 'AI vlada odlucila sama.' : 'Premijer odlucio bez potvrde GM-a.';
  const record = await answerPendingDecision(simulationId, world.stateId, decisionId, 'confirm', note);
  const resolved = [...(record.recent ?? []), ...(record.pending ?? [])].find((entry) => entry.id === Number(decisionId));
  if (resolved?.status === 'failed') report.skipped.push({ text: `${action.reason}: ${resolved.note ?? 'nije izvrseno'}` });
  else report.actions.push({ text: `${action.reason}; ${resolved?.note ?? 'izvrseno'}` });
}

async function executePremierWar(context) {
  const { plan, report, world } = context;
  for (const action of plan.actions) {
    if (action.type === 'prepare') {
      await saveWarPlan(world.stateId, { targetId: action.targetId, readyTurn: action.readyTurn });
      report.actions.push({ text: action.reason });
    } else if (action.type === 'cancel') {
      await clearWarPlan(world.stateId);
      report.actions.push({ text: action.reason });
    } else {
      await executeDecision({ ...context, action });
    }
  }
}

export { executePremierWar, planPremierWar };
