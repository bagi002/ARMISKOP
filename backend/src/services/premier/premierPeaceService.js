import { outcomeForWinner } from '../../../../shared/confederation/index.js';
import { findCrisisByWarId } from '../../repositories/confederation/independenceCrisisRepository.js';
import { listMemberStateIds } from '../../repositories/confederation/confederationRepublicRepository.js';
import {
  assessConfederationFatigue, assessSecessionFront, assessSecessionLossFor, describeSecessionLoss, opposingSecessionFront
} from '../confederation/secessionPeaceAssessment.js';
import { loadSecessionWarContext } from '../confederation/secessionLobbyService.js';
import {
  OFFER_COOLDOWN_TURNS, assessStalemate, assessVictory, buildStalemateTerms, buildVictoryTerms, describePeaceTerms, hasDecisiveLead,
  isOfferCoolingDown, pickPeaceTarget, shouldOfferDefeatPeace
} from '../../../../shared/government/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listDecisionsByKindSince, listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listActiveWarSides, listCeasefireWarIds, loadLatestArmyPoints, loadOwnArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadSecessionPeaceRule } from '../confederation/secessionPeaceService.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { assessStateWar, countOccupation, loadOfferTerms, loadPeaceMap, sideOf } from './premierPeaceShared.js';
import { offerToPlayer } from './premierPeaceNegotiation.js';

// Trazenje mira (REQ-SW-420): gubitnik nudi prekid vatre onome ko drzi najvise nase teritorije; pobjednik nudi mir
// "zadrzi okupirano" (REQ-SW-473); pat pozicija ili iscrpljenost nude prekid vatre (REQ-SW-472).
const KIND_LABELS = Object.freeze({ loss: 'rat je izgubljen', victory: 'pobjeda', stalemate: 'pat pozicija', fatigue: 'rat predugo traje' });

function opponentsOf(ctx, war) {
  const ids = war.sides[sideOf(war, ctx.world.stateId) === 'A' ? 'B' : 'A']
    .filter((stateId) => war.peaceRule(ctx.world.stateId, stateId).allowed);
  return ids.map((stateId) => ({ stateId, ...countOccupation(ctx.map, ctx.world.stateId, stateId), points: ctx.points.get(stateId) ?? 0 }));
}

// Protivnici koji gube rat, a drzimo njihovu teritoriju.
async function findVictory(ctx, war, opponents) {
  const won = [];
  for (const opponent of opponents.filter((entry) => entry.weHold > 0)) {
    const { assessment } = await assessStateWar(ctx.world.simulationId, opponent.stateId, war, ctx.params);
    const verdict = assessVictory({ opponent: assessment, weHold: opponent.weHold, weLost: false }, ctx.params);
    if (verdict.victory) won.push({ ...opponent, reason: verdict.reason });
  }
  const target = pickPeaceTarget(won, 'victory');
  return target ? { kind: 'victory', target, reasons: [target.reason], terms: buildVictoryTerms(ctx.params) } : null;
}

// Issue #322: republika duze odbija povratak, a posle predugog rata obje strane nude priznanje nezavisnosti.
async function resolveSecessionOffer(ctx, war, history) {
  const { stateId, simulationId } = ctx.world;
  const { confederationStateId, republicStateId } = war.crisis;
  const targetId = stateId === confederationStateId ? republicStateId : confederationStateId;
  if (!war.peaceRule(stateId, targetId).allowed) return { note: 'o miru odlučuju konfederacija i republika' };
  const members = await listMemberStateIds(simulationId, confederationStateId);
  const points = await cachedInPhase(`ownArmyPoints:${simulationId}`, () => loadOwnArmyPoints(simulationId));
  const front = assessSecessionFront(war, stateId, ctx.map, points, members);
  const context = await loadSecessionWarContext(simulationId, war.crisis, war, ctx.turnNumber);
  const target = { stateId: targetId };
  const ourLoss = assessSecessionLossFor(war.crisis, stateId, front, ctx.params, context.duration);
  if (ourLoss.losing) {
    const terms = await loadOfferTerms(stateId, ctx.params.ceasefireTurns);
    return { kind: 'loss', target, reasons: [`naša teritorija: ${describeSecessionLoss(front, ctx.params, ourLoss.threshold)}`],
      terms: { ...terms, template: 'status_quo', secessionOutcome: outcomeForWinner(war.crisis, targetId) } };
  }
  const opponentFront = opposingSecessionFront(front);
  const theirLoss = assessSecessionLossFor(war.crisis, targetId, opponentFront, ctx.params, context.duration);
  if (ctx.params.offerVictoryPeace && theirLoss.losing) {
    return { kind: 'victory', target, reasons: [`teritorija protivnika: ${describeSecessionLoss(opponentFront, ctx.params, theirLoss.threshold)}`],
      terms: { ...buildVictoryTerms(ctx.params), template: 'status_quo', secessionOutcome: outcomeForWinner(war.crisis, stateId) } };
  }
  const kfFront = stateId === confederationStateId ? front : opponentFront;
  const fatigue = assessConfederationFatigue(kfFront, ctx.params, context);
  if (fatigue.tooLong) {
    const terms = { template: 'status_quo', ceasefireTurns: ctx.params.ceasefireTurns, reparationsPercent: 0, reparationsTurns: 0 };
    return { kind: 'fatigue', target, reasons: [fatigue.reason], terms: { ...terms, reparationsPayer: 'sender', secessionOutcome: 'independence' } };
  }
  const stalemate = assessStalemate({ history, warStartTurn: war.startTurn, turnNumber: ctx.turnNumber }, ctx.params);
  if (!stalemate.stalled) return { note: stalemate.reason };
  return { kind: 'stalemate', target, reasons: [stalemate.reason], terms: {
    template: 'ceasefire', ceasefireTurns: ctx.params.ceasefireTurns
  } };
}

async function resolveOffer(ctx, war, history, assessment) {
  if (war.crisis) return resolveSecessionOffer(ctx, war, history);
  const opponents = opponentsOf(ctx, war);
  if (!opponents.length) return { note: 'o miru pregovara konfederacija, ne članica' };
  const decisive = hasDecisiveLead(ctx.points.get(ctx.world.stateId), opponents.reduce((sum, entry) => sum + entry.points, 0));
  const lossTarget = pickPeaceTarget(opponents, 'loss');
  // Ne nudi "izgubljen rat" dok se teritorija vraca ili dok drzimo prednost na terenu (REQ-SW-563).
  if (!decisive && shouldOfferDefeatPeace(assessment, history, lossTarget, ctx.params)) {
    return {
      kind: 'loss',
      target: lossTarget,
      reasons: assessment.reasons,
      terms: await loadOfferTerms(ctx.world.stateId, ctx.params.ceasefireTurns)
    };
  }
  if (ctx.params.offerVictoryPeace) {
    const victory = await findVictory(ctx, war, opponents);
    if (victory) return victory;
  }
  const stalemate = assessStalemate({ history, warStartTurn: war.startTurn, turnNumber: ctx.turnNumber }, ctx.params);
  if (!stalemate.stalled) return { note: stalemate.reason };
  const target = pickPeaceTarget(opponents, 'stalemate');
  const ourPoints = ctx.points.get(ctx.world.stateId) ?? 0;
  return {
    kind: 'stalemate',
    target,
    reasons: [stalemate.reason],
    terms: buildStalemateTerms(
      ctx.params,
      target ? { weHold: target.weHold, theyHold: target.theyHold } : {},
      {
        exhausted: Boolean(stalemate.exhausted),
        ourPoints,
        theirPoints: target?.points ?? 0
      }
    )
  };
}

function lossNote(war, assessment) {
  return `${war.name}: ${assessment.lost ? `izgubljen (${assessment.reasons.join('; ')})` : `nije izgubljen (gubitak ${assessment.lostPercent}%, ${assessment.streak} poteza zaredom)`}.`;
}

async function planWar(ctx, war, out) {
  const { world } = ctx;
  const { history, assessment } = await assessStateWar(world.simulationId, world.stateId, war, ctx.params);
  out.wars.push({ warId: war.warId, name: war.name, ...assessment, ceasefire: ctx.ceasefire.has(war.warId) });
  out.notes.push(lossNote(war, assessment));
  if (ctx.ceasefire.has(war.warId)) {
    out.skipped.push(`${war.name}: prekid vatre već važi.`);
    return;
  }
  const inWar = (decision) => Number(decision.payload.warId) === war.warId;
  if (ctx.open.some((decision) => inWar(decision) && Number(decision.payload.fromStateId) === world.stateId)) {
    out.skipped.push(`${war.name}: ponuda mira već čeka odgovor.`);
    return;
  }
  if (ctx.open.some((decision) => inWar(decision) && decision.stateId === world.stateId)) {
    out.skipped.push(`${war.name}: protivnik nam je ponudio mir; premijer odgovara u ovom potezu.`);
    return;
  }
  const offer = await resolveOffer(ctx, war, history, assessment);
  if (!offer.kind) {
    out.notes.push(`${war.name}: bez ponude (${offer.note}).`);
    return;
  }
  if (!offer.target) return;
  if (offer.kind !== 'loss' && isOfferCoolingDown(ctx.recent, { warId: war.warId, fromStateId: world.stateId, turnNumber: ctx.turnNumber })) {
    out.skipped.push(`${war.name}: naša ponuda je nedavno odbijena; nova poslije ${OFFER_COOLDOWN_TURNS} poteza.`);
    return;
  }
  const targetName = world.stateNames.get(offer.target.stateId) ?? `Država ${offer.target.stateId}`;
  out.actions.push({
    warId: war.warId, warName: war.name, targetId: offer.target.stateId, targetName, kind: offer.kind, terms: offer.terms, reasons: offer.reasons,
    reason: `${war.name}: ${KIND_LABELS[offer.kind]}, ponuda državi ${targetName}: ${describePeaceTerms(offer.terms)}, jer ${offer.reasons.join('; ')}`
  });
}

async function planPremierPeace(world, params, turnNumber) {
  const wars = (await listActiveWarSides(world.simulationId)).filter((war) => sideOf(war, world.stateId));
  if (!wars.length) return { actions: [], skipped: [], notes: ['Država nije u ratu.'], wars: [] };
  const ctx = {
    world, params, turnNumber,
    ceasefire: await listCeasefireWarIds(world.simulationId, turnNumber),
    open: await listOpenDecisionsByKind(world.simulationId, 'peace_offer'),
    recent: await listDecisionsByKindSince(world.simulationId, 'peace_offer', turnNumber - OFFER_COOLDOWN_TURNS),
    points: await cachedInPhase(`armyPoints:${world.simulationId}`, () => loadLatestArmyPoints(world.simulationId)),
    map: await loadPeaceMap(world.simulationId)
  };
  const out = { actions: [], skipped: [], notes: [], wars: [] };
  for (const war of wars) {
    war.crisis = await findCrisisByWarId(world.simulationId, war.warId);
    war.peaceRule = await loadSecessionPeaceRule(world.simulationId, war);
    await planWar(ctx, war, out);
  }
  return out;
}

async function executePremierPeace({ simulationId, plan, report, turnNumber, world }) {
  for (const action of plan.actions) {
    // Drzava igraca dobija ponudu kao pregovor sa kontra-ponudama (REQ-SW-609), ne kao odluku na cekanju.
    const negotiation = await offerToPlayer(simulationId, world, action, turnNumber);
    if (negotiation) {
      report.actions.push({ text: `${action.reason}; ${negotiation === 'cooldown' ? 'pregovor sa ovom državom je u toku ili skoro završen' : 'otvoren pregovor, čeka igrača'}.` });
      continue;
    }
    await withTransaction(() => createPendingDecision({
      simulationId, stateId: action.targetId, post: 'premier', optionKey: 'premier.peace', kind: 'peace_offer',
      payload: {
        warId: action.warId, fromStateId: world.stateId, fromStateName: world.stateName, ceasefireTurns: action.terms.ceasefireTurns,
        terms: action.terms, offerKind: action.kind
      },
      summary: `${world.stateName} nudi: ${describePeaceTerms(action.terms)} u ratu ${action.warName} (${action.reasons.join('; ')}).`,
      visibleTurn: turnNumber
    }));
    report.actions.push({ text: `${action.reason}; čeka odgovor.` });
  }
}

export { executePremierPeace, planPremierPeace };
