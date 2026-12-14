import {
  ADMISSION_OFFER_KIND, ADMISSION_STAGE_LABELS, UPRISING_ADMISSION_PRESSURE_RELATION, admissionBlock, decideAdmissionOffer,
  isAdmissionOfferDue, resolveAdmissionStage
} from '../../../../shared/confederation/index.js';
import { RELATION_DELTAS } from '../../../../shared/diplomacy/index.js';
import { normalizeMandateParams, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { findConfederationMembership, findStateFlags } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { listConfederationUprisings, uprisingSurvivalBlock } from '../../repositories/confederation/uprisingConfederationRepository.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { applyDiplomacyEvent, listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import {
  insertPendingDecision, listDecisionsByKindSince, listOpenDecisionsByKind
} from '../../repositories/government/pendingDecisionRepository.js';
import { loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { loadJoinTally } from './joinVoteService.js';

// Aktivna politika prijema (REQ-SW-806, Issue #182): dok ustanici drze teritoriju clanice, AI konfederacija i poslije
// mira trazi njihov prijem: ponuda, pa pritisak (odnosi), pa ultimatum (odbijanje daje povod za rat kao REQ-SW-368).

const SUMMARIES = Object.freeze({
  offer: (kf) => `${kf} nudi prijem u konfederaciju sa teritorijom koju drzite (doprinos iz vaseg pristupa konfederaciji).`,
  pressure: (kf) => `${kf} ponovo trazi da udjete u konfederaciju i vrsi pritisak (odnos ${UPRISING_ADMISSION_PRESSURE_RELATION}).`,
  ultimatum: (kf) => `Ultimatum: ${kf} trazi da udjete u konfederaciju. Odbijanje ili istek daje joj povod za rat (odnos ${RELATION_DELTAS.ultimatumRejected}).`
});

function offersFor(offers, confederationId, rebelId) {
  return offers.filter((offer) => Number(offer.payload.confederationId) === confederationId && Number(offer.payload.memberId) === rebelId);
}

async function sendOffer(simulationId, uprising, rebelName, stage, turnNumber) {
  const { confederationId, confederationName, rebelId } = uprising;
  return withTransaction(async () => {
    const decisionId = await insertPendingDecision({
      simulationId, stateId: rebelId, post: 'foreign', optionKey: 'foreign.confederation', kind: ADMISSION_OFFER_KIND,
      payload: { confederationId, confederationName, memberId: rebelId, memberName: rebelName, targetId: uprising.targetId, stage },
      summary: `${ADMISSION_STAGE_LABELS[stage]}: ${SUMMARIES[stage](confederationName)}`,
      createdTurn: turnNumber, expiresTurn: resolvePendingExpiry(turnNumber)
    });
    if (stage === 'pressure') {
      await applyDiplomacyEvent(simulationId, {
        turn: turnNumber, stateAId: confederationId, stateBId: rebelId, kind: 'confederation_admission_pressure',
        relationDelta: UPRISING_ADMISSION_PRESSURE_RELATION, note: `Pritisak konfederacije ${confederationName}: prijem ustanika`,
        refKey: `kf_admission_pressure:${decisionId}`
      });
    }
    return decisionId;
  });
}

async function answerAsAi(simulationId, uprising, decisionId, stage) {
  const { confederationId, rebelId } = uprising;
  const option = await loadMandateOptionState(rebelId, 'foreign.confederation', 'foreign');
  const params = normalizeMandateParams('foreign.confederation', option.params);
  const relationRow = (await listRelationRows(simulationId)).find((row) => (row.stateAId === rebelId && row.stateBId === confederationId)
    || (row.stateAId === confederationId && row.stateBId === rebelId));
  const points = await loadLatestArmyPoints(simulationId);
  const answer = decideAdmissionOffer({
    stage, wantsToJoin: Boolean(option.enabled && params.joinConfederation), relation: relationRow?.value ?? 0,
    atWarWithConfederation: await areStatesAtWar(simulationId, confederationId, rebelId),
    confederationPoints: points.get(confederationId) ?? 0, rebelPoints: points.get(rebelId) ?? 0
  });
  await answerPendingDecision(simulationId, rebelId, decisionId, answer.accept ? 'confirm' : 'reject', `Ministar spoljnih poslova: ${answer.reason}.`);
  return answer;
}

async function pursueAdmission(simulationId, uprising, offers, turnNumber, ai) {
  const { confederationId, rebelId } = uprising;
  const own = offersFor(offers, confederationId, rebelId);
  const openJoin = (await listOpenDecisionsByKind(simulationId, 'confederation_join')).some((entry) => Number(entry.payload.memberId) === rebelId);
  const block = admissionBlock({
    isMember: Boolean(await findConfederationMembership(simulationId, rebelId)),
    heldCityCount: Number(uprising.heldCityCount), stillOpposed: Boolean(uprising.stillOpposed),
    survivalBlock: uprisingSurvivalBlock(uprising), atWarWithConfederation: await areStatesAtWar(simulationId, confederationId, rebelId),
    pendingRequest: openJoin || own.some((offer) => offer.status === 'pending')
  });
  const lastOfferTurn = own.length ? Math.max(...own.map((offer) => offer.createdTurn)) : null;
  if (block || !isAdmissionOfferDue({ lastOfferTurn, turnNumber })) return null;
  // Ponuda ima smisla samo kada glasanje clanica na ponudu konfederacije moze proci (REQ-SW-797, REQ-SW-806).
  if (!(await loadJoinTally(simulationId, confederationId, rebelId, null, { initiative: true })).canPass) return null;
  const stage = resolveAdmissionStage(own);
  const rebelName = (await findStateFlags(simulationId, rebelId))?.name ?? `Drzava ${rebelId}`;
  const decisionId = await sendOffer(simulationId, uprising, rebelName, stage, turnNumber);
  const answer = ai.has(rebelId) ? await answerAsAi(simulationId, uprising, decisionId, stage) : null;
  return { rebelId, confederationId, stage, decisionId, accepted: answer?.accept ?? null };
}

// Odbijen ili istekao ultimatum: konfederacija dobija povod za rat (isti dogadjaj kao REQ-SW-368); refKey cuva idempotentnost.
async function punishRefusedUltimatums(simulationId, turnNumber) {
  for (const offer of await listDecisionsByKindSince(simulationId, ADMISSION_OFFER_KIND, 0)) {
    if (offer.payload.stage !== 'ultimatum' || !['rejected', 'expired'].includes(offer.status)) continue;
    await applyDiplomacyEvent(simulationId, {
      turn: offer.resolvedTurn ?? turnNumber, stateAId: offer.stateId, stateBId: Number(offer.payload.confederationId),
      kind: 'ultimatum_rejected', relationDelta: RELATION_DELTAS.ultimatumRejected,
      note: offer.status === 'expired' ? 'Ultimatum konfederacije za prijem istekao bez odgovora' : 'Odbijen ultimatum konfederacije za prijem',
      refKey: `kf_admission_ultimatum:${offer.id}`
    });
  }
}

async function applyUprisingAdmissionTurn(simulationId) {
  const ai = await listAiControlledStateIds(simulationId);
  if (!ai.size) return [];
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const offers = await listDecisionsByKindSince(simulationId, ADMISSION_OFFER_KIND, 0);
  const seen = new Set();
  const results = [];
  for (const uprising of await listConfederationUprisings(simulationId)) {
    if (seen.has(uprising.rebelId) || !ai.has(uprising.confederationId)) continue;
    seen.add(uprising.rebelId);
    const result = await pursueAdmission(simulationId, uprising, offers, turnNumber, ai);
    if (result) results.push(result);
  }
  await punishRefusedUltimatums(simulationId, turnNumber);
  return results;
}

export { applyUprisingAdmissionTurn };
