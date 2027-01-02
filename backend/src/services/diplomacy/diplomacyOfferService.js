import {
  ALLIANCE_NOTICE_TURNS,
  OFFER_VALID_TURNS,
  TREATY_KINDS,
  isTreatyKind,
  normalizeTreatyTerms,
  normalizeUltimatumTerms
} from '../../../../shared/diplomacy/index.js';
import { areStatesAtWar, listDiplomacyStates } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import {
  acceptAllianceCall,
  acceptTreatyOffer,
  acceptUltimatum,
  refuseAllianceCall,
  rejectUltimatum
} from '../../repositories/diplomacy/diplomacyOfferOutcomes.js';
import { applyDiplomacyEvent, findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { findActiveTreaty, findTreaty, setTreatyNotice } from '../../repositories/diplomacy/treatyRepository.js';
import { findOffer, findPendingOfferBetween, insertOffer, isAllianceCallStale, resolveOffer } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { validateUltimatumDemand } from '../../repositories/diplomacy/ultimatumExecutionRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { assertOfferAllowed } from './diplomacyRestrictionService.js';

// Radnje GM-a nad ponudama i sporazumima (REQ-SW-364, REQ-SW-367, REQ-SW-368, REQ-SW-370).
async function ensureDiplomacyStates(simulationId, fromStateId, toStateId) {
  if (fromStateId === toStateId) throw validationError('Ponuda mora biti upućena drugoj državi.', 'same_state');
  const known = new Set((await listDiplomacyStates(simulationId)).map((state) => state.id));
  if (!known.has(fromStateId) || !known.has(toStateId)) {
    throw validationError('Obje države moraju biti države ove simulacije (bez UN entiteta).', 'state_not_in_simulation');
  }
}

async function prepareTreatyOffer(simulationId, kind, fromStateId, toStateId, termsValue) {
  const { terms, error } = normalizeTreatyTerms(kind, termsValue);
  if (error) throw validationError(error, 'invalid_treaty_terms');
  if (await areStatesAtWar(simulationId, fromStateId, toStateId)) {
    throw conflictError('Države u međusobnom ratu ne mogu sklapati sporazume.', 'states_at_war');
  }
  // Vlada van scene i autonomija clanice KF (REQ-SW-908 / REQ-SW-910), clanica i njena KF (REQ-SW-1540): i pri slanju i pri prihvatanju.
  await assertOfferAllowed(simulationId, kind, fromStateId, toStateId);
  if (await findActiveTreaty(simulationId, kind, fromStateId, toStateId)) {
    throw conflictError(`${TREATY_KINDS[kind].label} između ovih država već postoji.`, 'treaty_exists');
  }
  return { terms, deadlineTurns: OFFER_VALID_TURNS };
}

async function prepareUltimatum(simulationId, fromStateId, toStateId, termsValue) {
  const { terms, error } = normalizeUltimatumTerms(termsValue);
  if (error) throw validationError(error, 'invalid_ultimatum_terms');
  await assertOfferAllowed(simulationId, 'ultimatum', fromStateId, toStateId);
  await validateUltimatumDemand(simulationId, { fromStateId, toStateId, terms });
  return { terms, deadlineTurns: terms.deadlineTurns };
}

async function createDiplomacyOffer(simulationIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const fromStateId = parsePositiveInteger(payload.fromStateId, 'Država pošiljalac');
  const toStateId = parsePositiveInteger(payload.toStateId, 'Država primalac');
  const kind = String(payload.kind ?? '');
  if (!isTreatyKind(kind) && kind !== 'ultimatum') throw validationError('Nepoznata vrsta ponude.', 'invalid_offer_kind');

  return withTransaction(async () => {
    await ensureDiplomacyStates(simulationId, fromStateId, toStateId);
    if (await findPendingOfferBetween(simulationId, kind, fromStateId, toStateId)) {
      throw conflictError('Ista ponuda između ovih država već čeka odgovor.', 'offer_pending');
    }
    const prepared = kind === 'ultimatum'
      ? await prepareUltimatum(simulationId, fromStateId, toStateId, payload.terms)
      : await prepareTreatyOffer(simulationId, kind, fromStateId, toStateId, payload.terms);
    const turn = await findTurnNumber(simulationId);
    const offerId = await insertOffer(simulationId, {
      kind, fromStateId, toStateId, terms: prepared.terms, createdTurn: turn, deadlineTurn: turn + prepared.deadlineTurns
    });
    if (kind === 'ultimatum') {
      await applyDiplomacyEvent(simulationId, {
        turn, stateAId: fromStateId, stateBId: toStateId, kind: 'ultimatum_sent',
        note: prepared.terms.text || 'Ultimatum', refKey: `ultimatum_sent:${offerId}`
      });
    }
    return offerId;
  });
}

async function loadPendingOffer(simulationId, offerIdValue) {
  const offer = await findOffer(simulationId, parsePositiveInteger(offerIdValue, 'ID ponude'));
  if (!offer) throw notFoundError('Ponuda nije pronađena.', 'offer_not_found');
  if (offer.status !== 'pending') throw conflictError('Na ovu ponudu je već odgovoreno.', 'offer_resolved');
  return offer;
}

async function answerDiplomacyOffer(simulationIdValue, offerIdValue, answer) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return withTransaction(async () => {
    const offer = await loadPendingOffer(simulationId, offerIdValue);
    const turn = await findTurnNumber(simulationId);
    if (answer === 'withdraw') {
      if (offer.kind === 'alliance_call') throw conflictError('Poziv saveznika u rat se ne povlači.', 'offer_not_withdrawable');
      await resolveOffer(offer.id, 'withdrawn', turn, 'Povučena');
      return offer.id;
    }
    if (offer.kind === 'alliance_call' && (await isAllianceCallStale(offer))) {
      // Pozivalac je izasao iz rata / sa strane poziva: odgovor nema efekta (bez kazne i bez ulaska u rat).
      await resolveOffer(offer.id, 'expired', turn, 'Pozivalac više nije na strani poziva');
      return offer.id;
    }
    if (answer === 'reject') {
      await resolveOffer(offer.id, 'rejected', turn, 'Odbijena');
      if (offer.kind === 'ultimatum') await rejectUltimatum(simulationId, offer, turn);
      if (offer.kind === 'alliance_call') await refuseAllianceCall(simulationId, offer, turn);
      return offer.id;
    }
    let note = 'Prihvaćena';
    if (offer.kind === 'ultimatum') note = `Prihvaćen: ${await acceptUltimatum(simulationId, offer, turn)}`;
    else if (offer.kind === 'alliance_call') await acceptAllianceCall(simulationId, offer, turn);
    else {
      await prepareTreatyOffer(simulationId, offer.kind, offer.fromStateId, offer.toStateId, offer.terms);
      await acceptTreatyOffer(simulationId, offer, turn);
    }
    await resolveOffer(offer.id, 'accepted', turn, note);
    return offer.id;
  });
}

// Najava raskida saveza: savez vazi jos 2 poteza. Ostali sporazumi traju do isteka roka.
async function cancelDiplomacyTreaty(simulationIdValue, treatyIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const treatyId = parsePositiveInteger(treatyIdValue, 'ID sporazuma');
  return withTransaction(async () => {
    const treaty = await findTreaty(simulationId, treatyId);
    if (!treaty || treaty.status !== 'active') throw notFoundError('Aktivan sporazum nije pronađen.', 'treaty_not_found');
    if (treaty.kind !== 'alliance') throw conflictError('Samo savez se raskida najavom; ostali sporazumi traju do isteka roka.', 'treaty_not_cancellable');
    if (treaty.noticeTurn !== null) throw conflictError('Raskid ovog saveza je već najavljen.', 'treaty_notice_exists');
    const byStateId = Number(payload.stateId ?? treaty.stateAId);
    if (byStateId !== treaty.stateAId && byStateId !== treaty.stateBId) throw validationError('Raskid najavljuje strana saveza.', 'not_treaty_party');
    const turn = await findTurnNumber(simulationId);
    await setTreatyNotice(treaty.id, turn, turn + ALLIANCE_NOTICE_TURNS);
    await applyDiplomacyEvent(simulationId, {
      turn, stateAId: byStateId, stateBId: byStateId === treaty.stateAId ? treaty.stateBId : treaty.stateAId,
      kind: 'alliance_notice', note: `Najavljen raskid saveza (važi do poteza ${turn + ALLIANCE_NOTICE_TURNS})`, refKey: `alliance_notice:${treaty.id}`
    });
    return treaty.id;
  });
}

export { answerDiplomacyOffer, cancelDiplomacyTreaty, createDiplomacyOffer };
