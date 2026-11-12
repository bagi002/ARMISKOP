import {
  assessWar, buildPeaceTerms, decideCeasefireOffer, describePeaceTerms, evaluatePeaceTerms, normalizeMandateParams, normalizePremierParams
} from '../../../../shared/government/index.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import {
  listActiveWarSides, listCeasefireWarIds, listTerritoryHistory, loadLatestArmyPoints
} from '../../repositories/premier/premierWarRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { answerPendingDecision, createPendingDecision } from '../government/pendingDecisionService.js';
import { loadMilitaryFunds } from './warTensionService.js';

// Trazenje mira i odgovor na ponudu (REQ-SW-420, REQ-SW-421).
function sideOf(war, stateId) {
  if (war.sides.A.includes(stateId)) return 'A';
  return war.sides.B.includes(stateId) ? 'B' : null;
}

async function assessStateWar(simulationId, stateId, war, params) {
  const history = await listTerritoryHistory(stateId, Math.max(0, war.startTurn - 1));
  const funds = await loadMilitaryFunds({ simulationId, stateId });
  return { history, assessment: assessWar({ history, warStartTurn: war.startTurn, militaryBalance: funds.balance }, params) };
}

async function planPremierPeace(world, params, turnNumber) {
  const wars = (await listActiveWarSides(world.simulationId)).filter((war) => sideOf(war, world.stateId));
  if (!wars.length) return { actions: [], skipped: [], notes: ['Drzava nije u ratu.'], wars: [] };
  const ceasefire = await listCeasefireWarIds(world.simulationId, turnNumber);
  const open = await listOpenDecisionsByKind(world.simulationId, 'peace_offer');
  const points = await loadLatestArmyPoints(world.simulationId);
  const actions = [];
  const notes = [];
  const skipped = [];
  const summaries = [];
  for (const war of wars) {
    const { assessment } = await assessStateWar(world.simulationId, world.stateId, war, params);
    summaries.push({ warId: war.warId, name: war.name, ...assessment, ceasefire: ceasefire.has(war.warId) });
    notes.push(`${war.name}: ${assessment.lost ? `izgubljen (${assessment.reasons.join('; ')})` : `nije izgubljen (gubitak ${assessment.lostPercent}%, ${assessment.streak} poteza zaredom)`}.`);
    if (!assessment.lost) continue;
    if (ceasefire.has(war.warId)) { skipped.push(`${war.name}: prekid vatre vec vazi.`); continue; }
    if (open.some((decision) => decision.payload.warId === war.warId && decision.payload.fromStateId === world.stateId)) {
      skipped.push(`${war.name}: ponuda mira vec ceka odgovor.`);
      continue;
    }
    const opponents = war.sides[sideOf(war, world.stateId) === 'A' ? 'B' : 'A'];
    const targetId = [...opponents].sort((left, right) => (points.get(right) ?? 0) - (points.get(left) ?? 0) || left - right)[0];
    if (targetId === undefined) continue;
    const targetName = world.stateNames.get(targetId) ?? `Drzava ${targetId}`;
    actions.push({
      warId: war.warId, warName: war.name, targetId, targetName, reasons: assessment.reasons,
      reason: `${war.name}: ponuda prekida vatre (${params.ceasefireTurns} poteza) drzavi ${targetName}, jer ${assessment.reasons.join('; ')}`
    });
  }
  return { actions, skipped, notes, wars: summaries };
}

// Uslovi ponude: sablon ministra spoljnih poslova (foreign.peaceTerms) ili prekid vatre premijera (REQ-SW-438).
async function loadOfferTerms(stateId, ceasefireTurns) {
  const option = await loadMandateOptionState(stateId, 'foreign.peaceTerms', 'foreign');
  return buildPeaceTerms(option.enabled ? normalizeMandateParams('foreign.peaceTerms', option.params) : null, ceasefireTurns);
}

async function executePremierPeace({ simulationId, plan, report, turnNumber, world, params }) {
  const terms = await loadOfferTerms(world.stateId, params.ceasefireTurns);
  for (const action of plan.actions) {
    await withTransaction(() => createPendingDecision({
      simulationId, stateId: action.targetId, post: 'premier', optionKey: 'premier.peace', kind: 'peace_offer',
      payload: { warId: action.warId, fromStateId: world.stateId, fromStateName: world.stateName, ceasefireTurns: terms.ceasefireTurns, terms },
      summary: `${world.stateName} nudi: ${describePeaceTerms(terms)} u ratu ${action.warName} (${action.reasons.join('; ')}).`,
      visibleTurn: turnNumber
    }));
    report.actions.push({ text: `${action.reason}; uslovi: ${describePeaceTerms(terms)}; ceka odgovor.` });
  }
}

function countOccupation(map, us, them) {
  let weHold = 0;
  let theyHold = 0;
  (map?.holders ?? []).forEach((holder, local) => {
    const official = map.officials[local];
    if (Number(holder) === us && Number(official) === them) weHold += 1;
    if (Number(holder) === them && Number(official) === us) theyHold += 1;
  });
  return { weHold, theyHold };
}

// Premijer ima konacnu odluku; ministar spoljnih poslova (foreign.peaceTerms) ocjenjuje uslove ponude.
async function combineWithTerms(simulationId, decision, assessment, verdict) {
  const option = await loadMandateOptionState(decision.stateId, 'foreign.peaceTerms', 'foreign');
  if (!option.enabled || !decision.payload.terms) return verdict;
  const params = normalizeMandateParams('foreign.peaceTerms', option.params);
  const occupation = countOccupation(await findSimulationMap(simulationId), decision.stateId, Number(decision.payload.fromStateId));
  const terms = evaluatePeaceTerms(decision.payload.terms, { ...occupation, weLost: assessment.lost }, params);
  if (terms.verdict === 'reject') return { accept: false, reason: `ministar odbija uslove: ${terms.reason}` };
  if (terms.verdict === 'favorable') return { accept: true, reason: `ministar preporucuje uslove: ${terms.reason}` };
  return { ...verdict, reason: `${verdict.reason}; uslovi: ${terms.reason}` };
}

// Druga faza: premijeri sa premier.peace i odgovaranjem rjesavaju ponude upucene njihovoj drzavi.
// Vraca Map(stateId -> [tekst]) za izvjestaje opcije premier.peace.
async function answerPeaceOffers(simulationId) {
  const answered = new Map();
  const wars = await listActiveWarSides(simulationId);
  for (const decision of await listOpenDecisionsByKind(simulationId, 'peace_offer')) {
    const option = await loadMandateOptionState(decision.stateId, 'premier.peace', 'premier');
    const params = normalizePremierParams('premier.peace', option.params);
    if (!option.enabled || !params.answerOffers) continue;
    const war = wars.find((entry) => entry.warId === Number(decision.payload.warId));
    if (!war) continue;
    const { history, assessment } = await assessStateWar(simulationId, decision.stateId, war, params);
    const verdict = await combineWithTerms(simulationId, decision, assessment, decideCeasefireOffer({ history, assessment }, params));
    await answerPendingDecision(simulationId, decision.stateId, decision.id, verdict.accept ? 'confirm' : 'reject', `Premijer: ${verdict.reason}.`);
    const text = `Ponuda drzave ${decision.payload.fromStateName}: ${verdict.accept ? 'prihvacena' : 'odbijena'} (${verdict.reason})`;
    answered.set(decision.stateId, [...(answered.get(decision.stateId) ?? []), text]);
  }
  return answered;
}

export { answerPeaceOffers, executePremierPeace, planPremierPeace };
