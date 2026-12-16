import { STATE_BUDGET } from '../../../../shared/economy/index.js';
import { UNKNOWN_CONSENT, decideAiPeace, listPeaceBurdens } from '../../../../shared/game/aiStateConsent.js';
import {
  decideAllianceCall, decideCeasefireOffer, decideCreditOffer, normalizeMandateParams, normalizePremierParams, resolveShortfall
} from '../../../../shared/government/index.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listActiveWarSides, loadLatestArmyPoints, loadOwnArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listMemberStateIds } from '../../repositories/confederation/confederationRepublicRepository.js';
import { loadSecessionSettlement } from '../../repositories/confederation/secessionSettlementRepository.js';
import { assessSecessionFront, decideSecessionOutcome, losingSecessionFrontFor } from '../confederation/secessionPeaceAssessment.js';
import { loadSecessionWarContext } from '../confederation/secessionLobbyService.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadFinanceState } from '../finance/financeContext.js';
import { assessStateWar, countOccupation } from '../premier/premierPeaceShared.js';
import { normalizePeacePayload } from '../simulationWarService.js';
import { decideUprisingSettlementConsent } from '../peace/uprisingSettlementService.js';

// Kako AI drzava odgovara na predlog igraca (REQ-SW-574). Koriste se postojeca pravila vlade, sa parametrima
// mandata drzave (podrazumijevani kada mandat nije ukljucen), da AI ne bi zavisio od rucnog podesavanja GM-a.
const CREDIT_NEED_TURNS = 2;

async function consentParams(stateId) {
  const option = await loadMandateOptionState(stateId, 'foreign.consent', 'foreign');
  return normalizeMandateParams('foreign.consent', option.params);
}

async function relationOf(simulationId, left, right) {
  const row = (await listRelationRows(simulationId)).find((entry) => (entry.stateAId === left && entry.stateBId === right)
    || (entry.stateAId === right && entry.stateBId === left));
  return row?.value ?? 0;
}

// Kredit igraca AI drzavi: pravilo ministra finansija/spoljnih poslova za ponudu kredita (kamata i potreba za novcem).
async function decideCredit(simulationId, stateId, payload) {
  const finance = await loadFinanceState(simulationId, stateId);
  const needsMoney = finance ? resolveShortfall(finance, CREDIT_NEED_TURNS) > 0 : false;
  return decideCreditOffer({ interestPercent: Number(payload.interestPercent), needsMoney }, await consentParams(stateId));
}

// AI drzava kao saveznik u ratu: pravilo poziva saveznika (odnos prema strani i puna vojna kasa).
async function decideJoinWar(simulationId, stateId, payload) {
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === Number(payload.warId));
  if (!war) return { accept: false, reason: 'rat vise nije aktivan' };
  const friends = war.sides[payload.side] ?? [];
  const relations = await Promise.all(friends.map((id) => relationOf(simulationId, stateId, id)));
  const relation = relations.length ? Math.max(...relations) : -100;
  const balances = await loadPotBalances(stateId);
  return decideAllianceCall({ relation, militaryBalance: balances?.[STATE_BUDGET.MILITARY] ?? 0 }, await consentParams(stateId));
}

// Mir: odgovor premijera na prekid vatre, pa provjera ustupaka (teritorija, novac, razoruzanje).
async function decidePeace(simulationId, stateId, payload) {
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === Number(payload.warId));
  if (!war) return { accept: false, reason: 'rat vise nije aktivan' };
  // Rjesenje konfederacije sa prijemom ustanika (REQ-SW-796): ustanici i napadnuta clanica odlucuju po legitimitetu.
  const settlement = await decideUprisingSettlementConsent(simulationId, stateId, payload.body);
  if (settlement) return settlement;
  const body = normalizePeacePayload(payload.body);
  const crisis = await loadSecessionSettlement(simulationId, war.warId, body);
  const option = await loadMandateOptionState(stateId, 'premier.peace', 'premier');
  const params = normalizePremierParams('premier.peace', option.params);
  const { history, assessment } = await assessStateWar(simulationId, stateId, war, params);
  const map = await findSimulationMap(simulationId);
  const participantIds = war.participants.filter((entry) => entry.stateId === stateId).map((entry) => entry.id);
  const burdens = listPeaceBurdens(body, { aiStateId: stateId, participantIds });
  if (crisis) {
    const members = await listMemberStateIds(simulationId, crisis.confederationStateId);
    const front = assessSecessionFront({ ...war, crisis }, stateId, map, await loadOwnArmyPoints(simulationId), members);
    const context = await loadSecessionWarContext(simulationId, crisis, war, await findSimulationTurnNumber(simulationId));
    const base = body.secessionOutcome
      ? decideSecessionOutcome(crisis, stateId, body.secessionOutcome, front, params, context)
      : decideCeasefireOffer({ history, assessment, ...front }, params);
    return decideAiPeace({ base, lost: losingSecessionFrontFor(crisis, stateId, front, params, context.duration), burdens });
  }
  const points = await loadLatestArmyPoints(simulationId);
  const own = war.participants.find((entry) => entry.stateId === stateId);
  const enemies = war.participants.filter((entry) => own && entry.side !== own.side).map((entry) => entry.stateId);
  const occupation = enemies.reduce((sum, enemyId) => {
    const next = countOccupation(map, stateId, enemyId);
    return { weHold: sum.weHold + next.weHold, theyHold: sum.theyHold + next.theyHold };
  }, { weHold: 0, theyHold: 0 });
  const theirPoints = enemies.reduce((sum, id) => sum + (points?.get(id) ?? 0), 0);
  const base = decideCeasefireOffer({ history, assessment, ...occupation, ourPoints: points?.get(stateId) ?? 0, theirPoints }, params);
  return decideAiPeace({ base, lost: Boolean(assessment.lost), burdens });
}

const AI_CONSENT_RESOLVERS = Object.freeze({
  budget_transfer: decideCredit,
  war_participants: decideJoinWar,
  peace_agreement: decidePeace
});

// Vraca { accept, reason }; nepoznata vrsta ili greska pravila znaci odbijanje (sigurno podrazumijevano).
async function resolveAiConsent(simulationId, proposal, stateId) {
  const resolver = AI_CONSENT_RESOLVERS[proposal.kind];
  if (!resolver) return UNKNOWN_CONSENT;
  try {
    return await resolver(simulationId, Number(stateId), proposal.payload);
  } catch (error) {
    return { accept: false, reason: `odluka nije mogla biti donesena (${error.message})` };
  }
}

export { AI_CONSENT_RESOLVERS, resolveAiConsent };
