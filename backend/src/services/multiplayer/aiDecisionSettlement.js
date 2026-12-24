import { listOpenPendingDecisions } from '../../repositories/government/pendingDecisionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { applyForeignConsent } from '../foreign/foreignConsentService.js';
import { isWaitingForVotes } from '../confederation/joinVoteService.js';
import { isWaitingForIndependenceVotes } from '../confederation/independenceVoteService.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';
import { answerPeaceOffers } from '../premier/premierPeaceAnswerService.js';
import { answerAiStateOffers } from './aiDiplomacyService.js';

// Odluke AI drzava nikad ne idu ljudima (REQ-SW-574). Na kraju poteza:
// 1) ponude mira upucene AI drzavi odgovara premijer (i bez ukljucene opcije),
// 2) zahtjeve drugih drzava (kredit, pristup, nezavisnost, poziv saveznika) odgovara pravilo saglasnosti,
// 3) sopstvene predloge vlade (rat, ulazak u rat, kabinet) AI vlada potvrdjuje sama,
// 4) sto i dalje ceka (npr. greska pravila) odbija se, da ne zavrsi u redu igraca.
const INCOMING_KINDS = new Set([
  'peace_offer', 'credit_request', 'credit_offer', 'confederation_join',
  'confederation_rights_demand', 'independence_response', 'confederation_admission_offer', 'secession_pact_offer'
]);

async function answerAiPhase(label, phase) {
  try {
    await phase();
  } catch (error) {
    console.error(`AI države: ${label}:`, error);
  }
}

async function closeDecision(simulationId, decision) {
  const incoming = INCOMING_KINDS.has(decision.kind);
  const answer = incoming ? 'reject' : 'confirm';
  const reason = incoming ? 'AI vlada: zahtjev nije prihvaćen.' : 'AI vlada odlučila sama, bez ljudske potvrde.';
  try {
    await answerPendingDecision(simulationId, decision.stateId, decision.id, answer, reason);
    return { decisionId: decision.id, stateId: decision.stateId, kind: decision.kind, answer };
  } catch (error) {
    await answerPendingDecision(simulationId, decision.stateId, decision.id, 'reject', `AI vlada: ${error.message}`).catch(() => null);
    return { decisionId: decision.id, stateId: decision.stateId, kind: decision.kind, answer: 'reject' };
  }
}

async function settleAiStateDecisions(simulationId, aiStateIds) {
  if (!aiStateIds?.size) return [];
  await answerAiPhase('odgovori na mir', () => answerPeaceOffers(simulationId, { forceStateIds: aiStateIds }));
  await answerAiPhase('saglasnost', () => applyForeignConsent(simulationId, { forceStateIds: aiStateIds }));
  // Diplomatske ponude AI drzavi (REQ-SW-576): sporazumi i ultimatumi dobijaju odgovor u istom potezu.
  await answerAiPhase('diplomatske ponude', () => answerAiStateOffers(simulationId, aiStateIds));
  const open = (await listOpenPendingDecisions(simulationId)).filter((decision) => aiStateIds.has(decision.stateId));
  const closed = [];
  const turnNumber = await findSimulationTurnNumber(simulationId);
  for (const decision of open) {
    // Zahtjev za prijem ceka glas igraca-clanice do sledeceg poteza (REQ-SW-733).
    if (decision.kind === 'confederation_join' && await isWaitingForVotes(simulationId, decision, turnNumber)) continue;
    // Odgovor na nezavisnost ceka glas igraca-clanice do sledeceg poteza (REQ-SW-802).
    if (decision.kind === 'independence_response' && await isWaitingForIndependenceVotes(simulationId, {
      crisisId: decision.payload?.crisisId, sinceTurn: decision.createdTurn
    }, turnNumber)) continue;
    closed.push(await closeDecision(simulationId, decision));
  }
  return closed;
}

export { INCOMING_KINDS, settleAiStateDecisions };
