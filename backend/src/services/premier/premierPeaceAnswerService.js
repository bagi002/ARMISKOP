import { SECESSION_OUTCOMES } from '../../../../shared/confederation/index.js';
import { findCrisisByWarId } from '../../repositories/confederation/independenceCrisisRepository.js';
import { listMemberStateIds } from '../../repositories/confederation/confederationRepublicRepository.js';
import { assessSecessionFront, decideSecessionOutcome } from '../confederation/secessionPeaceAssessment.js';
import { loadSecessionWarContext } from '../confederation/secessionLobbyService.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import {
  decideCeasefireOffer, evaluatePeaceTerms, normalizeMandateParams, normalizePremierParams
} from '../../../../shared/government/index.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listActiveWarSides, loadLatestArmyPoints, loadOwnArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { loadSecessionPeaceRule } from '../confederation/secessionPeaceService.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';
import { assessStateWar, countOccupation } from './premierPeaceShared.js';

// Odgovor premijera na ponude mira (REQ-SW-421, REQ-SW-472, REQ-SW-473). Radi van kesa faze jer prihvacen mir
// moze mijenjati mapu; za jedan rat i par drzava prihvata se najvise jedna ponuda u potezu.

// Premijer ima konacnu odluku; ministar spoljnih poslova (foreign.peaceTerms) ocjenjuje uslove ponude.
async function combineWithTerms(simulationId, decision, assessment, verdict) {
  const option = await loadMandateOptionState(decision.stateId, 'foreign.peaceTerms', 'foreign');
  if (!option.enabled || !decision.payload.terms) return verdict;
  const params = normalizeMandateParams('foreign.peaceTerms', option.params);
  const occupation = countOccupation(await findSimulationMap(simulationId), decision.stateId, Number(decision.payload.fromStateId));
  const terms = evaluatePeaceTerms(decision.payload.terms, { ...occupation, weLost: assessment.lost }, params);
  if (terms.verdict === 'reject') return { accept: false, reason: `ministar odbija uslove: ${terms.reason}` };
  if (terms.verdict === 'favorable') return { accept: true, reason: `ministar preporučuje uslove: ${terms.reason}` };
  return { ...verdict, reason: `${verdict.reason}; uslovi: ${terms.reason}` };
}

function pairKey(warId, left, right) {
  return `${warId}:${Math.min(left, right)}:${Math.max(left, right)}`;
}

// Pobjednik koji je sam ponudio mir "zadrzi okupirano" ne prihvata slabiju ponudu iste drzave u istom ratu.
function hasOwnVictoryOffer(offers, decision) {
  return offers.some((offer) => offer.id !== decision.id && offer.payload.offerKind === 'victory'
    && offer.stateId === Number(decision.payload.fromStateId)
    && Number(offer.payload.fromStateId) === decision.stateId
    && Number(offer.payload.warId) === Number(decision.payload.warId));
}

async function decideOffer(simulationId, decision, war, params, { offers, settled, points }) {
  if (settled.has(pairKey(war.warId, decision.stateId, Number(decision.payload.fromStateId)))) {
    return { accept: false, reason: 'u ovom potezu je već prihvaćena druga ponuda za ovaj rat' };
  }
  if (hasOwnVictoryOffer(offers, decision)) return { accept: false, reason: 'čekamo odgovor na našu pobjedničku ponudu' };
  const fromId = Number(decision.payload.fromStateId);
  const rule = (await loadSecessionPeaceRule(simulationId, war))(fromId, decision.stateId);
  if (!rule.allowed) return { accept: false, reason: rule.reason };
  const { history, assessment } = await assessStateWar(simulationId, decision.stateId, war, params);
  const map = await findSimulationMap(simulationId);
  const crisis = await findCrisisByWarId(simulationId, war.warId);
  if (crisis) {
    const members = await listMemberStateIds(simulationId, crisis.confederationStateId);
    const front = assessSecessionFront({ ...war, crisis }, decision.stateId, map, await loadOwnArmyPoints(simulationId), members);
    const terms = decision.payload.terms;
    if (Object.hasOwn(SECESSION_OUTCOMES, terms?.secessionOutcome)) {
      const context = await loadSecessionWarContext(simulationId, crisis, war, await findSimulationTurnNumber(simulationId));
      return decideSecessionOutcome(crisis, decision.stateId, terms.secessionOutcome, front, params, context);
    }
    if (terms && terms.template !== 'ceasefire') return { accept: false, reason: 'ponuda nema ishod nezavisnosti' };
    return decideCeasefireOffer({ history, assessment, ...front }, params);
  }
  const occupation = countOccupation(map, decision.stateId, fromId);
  return combineWithTerms(
    simulationId,
    decision,
    assessment,
    decideCeasefireOffer({
      history,
      assessment,
      ...occupation,
      ourPoints: points?.get(decision.stateId) ?? 0,
      theirPoints: points?.get(fromId) ?? 0
    }, params)
  );
}

function isExecuted(record, decisionId) {
  const resolved = [...(record?.recent ?? []), ...(record?.pending ?? [])].find((entry) => entry.id === Number(decisionId));
  return resolved?.status !== 'failed';
}

// Druga faza: premijeri sa premier.peace i odgovaranjem rjesavaju ponude upucene njihovoj drzavi.
// Vraca Map(stateId -> [tekst]) za izvjestaje opcije premier.peace.
// forceStateIds (REQ-SW-574): AI drzave u partiji sa igracima odgovaraju uvijek, i bez ukljucene opcije.
async function answerPeaceOffers(simulationId, { forceStateIds = null } = {}) {
  const answered = new Map();
  const settled = new Set();
  const wars = await listActiveWarSides(simulationId);
  const offers = await listOpenDecisionsByKind(simulationId, 'peace_offer');
  const points = await loadLatestArmyPoints(simulationId);
  for (const decision of offers) {
    if (forceStateIds && !forceStateIds.has(decision.stateId)) continue;
    const option = await loadMandateOptionState(decision.stateId, 'premier.peace', 'premier');
    const params = normalizePremierParams('premier.peace', option.params);
    if (!forceStateIds && (!option.enabled || !params.answerOffers)) continue;
    const war = wars.find((entry) => entry.warId === Number(decision.payload.warId));
    if (!war) continue;
    const verdict = await decideOffer(simulationId, decision, war, params, { offers, settled, points });
    const record = await answerPendingDecision(simulationId, decision.stateId, decision.id, verdict.accept ? 'confirm' : 'reject', `Premijer: ${verdict.reason}.`);
    if (verdict.accept && isExecuted(record, decision.id)) settled.add(pairKey(war.warId, decision.stateId, Number(decision.payload.fromStateId)));
    const text = `Ponuda države ${decision.payload.fromStateName}: ${verdict.accept ? 'prihvacena' : 'odbijena'} (${verdict.reason})`;
    answered.set(decision.stateId, [...(answered.get(decision.stateId) ?? []), text]);
  }
  return answered;
}

export { answerPeaceOffers };
