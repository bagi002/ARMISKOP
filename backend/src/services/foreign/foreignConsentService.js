import { STATE_BUDGET } from '../../../../shared/economy/index.js';
import { decideRightsDemand } from '../../../../shared/confederation/index.js';
import {
  decideAllianceCall, decideConfederationJoin, decideCreditOffer, decideCreditRequest,
  normalizeMandateParams, resolveShortfall
} from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { countStateSoldiers, listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { countStateWeapons } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { isWaitingForVotes, loadJoinTally } from '../confederation/joinVoteService.js';
import { isAtWar, sharesConfederationNation } from './foreignConfederationKinship.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listPendingOffers } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { insertMandateReport } from '../../repositories/government/mandateReportRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { answerIndependenceCrises } from './foreignIndependenceConsent.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { answerDiplomacyOffer } from '../diplomacy/diplomacyOfferService.js';
import { loadFinanceState } from '../finance/financeContext.js';
import { findPostHolder } from '../government/governmentHolder.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';

// Faza saglasnosti (REQ-SW-439): drzave sa ukljucenim foreign.consent odgovaraju na zahtjeve upucene njima;
// ostale zahtjeve rjesava GM (u multiplayeru vlasnik) na traci odluka.
const CREDIT_NEED_TURNS = 2;

// forceStateIds (REQ-SW-574): AI drzave odgovaraju i bez ukljucene opcije, sa podrazumijevanim parametrima.
async function loadConsentParams(simulationId, forceStateIds = null) {
  if (forceStateIds) {
    const enabled = await loadConsentParams(simulationId);
    return new Map([...forceStateIds].map((id) => [id, enabled.get(id) ?? normalizeMandateParams('foreign.consent', {})]));
  }
  const rows = await all(
    "SELECT state_id, params_json FROM simulation_mandates WHERE simulation_id = ? AND post = 'foreign' AND option_key = 'foreign.consent' AND enabled = 1;",
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), normalizeMandateParams('foreign.consent', JSON.parse(row.params_json || '{}'))]));
}

function relationLookup(rows) {
  const values = new Map(rows.flatMap((row) => [[`${row.stateAId}:${row.stateBId}`, row.value], [`${row.stateBId}:${row.stateAId}`, row.value]]));
  return (left, right) => values.get(`${left}:${right}`) ?? 0;
}

async function loadLeaveRelation(simulationId, stateId) {
  const rows = await all(
    `SELECT params_json FROM simulation_mandates
     WHERE simulation_id = ? AND state_id = ? AND post = 'foreign' AND option_key = 'foreign.confederation' AND enabled = 1
     LIMIT 1;`,
    [simulationId, stateId]
  );
  if (!rows.length) return undefined;
  try {
    const parsed = JSON.parse(rows[0].params_json || '{}');
    return parsed.leaveRelation != null ? Number(parsed.leaveRelation) : undefined;
  } catch {
    return undefined;
  }
}

async function decideDecision(simulationId, decision, params, relationOf) {
  const payload = decision.payload;
  if (decision.kind === 'exile_uprising_approval') return { accept: true, reason: 'saglasnost matične države' };
  if (decision.kind === 'exile_unit_formation') return { accept: true, reason: 'matična država odobrava formiranje jedinice' };
  if (decision.kind === 'credit_request') {
    const finance = await loadFinanceState(simulationId, decision.stateId);
    return decideCreditRequest({
      relation: relationOf(decision.stateId, Number(payload.borrowerId)), amount: Number(payload.amount),
      foreignBalance: finance?.foreignBalance ?? 0, foreignMandatory: finance?.foreignMandatory ?? 0
    }, params);
  }
  if (decision.kind === 'credit_offer') {
    const finance = await loadFinanceState(simulationId, decision.stateId);
    return decideCreditOffer({ interestPercent: Number(payload.interestPercent), needsMoney: finance ? resolveShortfall(finance, CREDIT_NEED_TURNS) > 0 : false }, params);
  }
  if (decision.kind === 'confederation_rights_demand') {
    const members = await listConfederationRules(simulationId, decision.stateId);
    const demander = members.find((entry) => entry.stateId === Number(payload.memberId));
    const leaveRelation = await loadLeaveRelation(simulationId, decision.stateId);
    const strengths = await loadMemberStrengths(simulationId, decision.stateId);
    return decideRightsDemand({
      relation: relationOf(decision.stateId, Number(payload.memberId)),
      request: payload,
      currentContribution: demander?.contributionPercent ?? payload.currentContributionPercent,
      memberIndependence: demander?.independence,
      memberIndependenceDesire: demander?.independenceDesire,
      memberPowerBias: demander?.powerBias,
      memberStrength: strengths.get(Number(payload.memberId)),
      // Velicina ustupka: trenutna prava clanice i vojska KF (REQ-SW-744).
      currentRules: demander ? { unAllowed: demander.unAllowed, armyAllowed: demander.armyAllowed, armyLimit: demander.armyLimit, weaponLimits: demander.weaponLimits, universityControl: demander.universityControl } : null,
      confederationSoldiers: await countStateSoldiers(simulationId, decision.stateId),
      confederationWeapons: await countStateWeapons(simulationId, decision.stateId),
      memberStances: members,
      leaveRelation
    }, params);
  }
  return decideConfederationJoin({
    relation: relationOf(decision.stateId, Number(payload.memberId)),
    sameNation: await sharesConfederationNation(simulationId, Number(payload.memberId), decision.stateId),
    applicantAtWar: await isAtWar(simulationId, Number(payload.memberId)),
    tally: await loadJoinTally(simulationId, decision.stateId, Number(payload.memberId), decision)
  }, params);
}

const DECISION_LABELS = Object.freeze({
  credit_request: (payload) => `Zahtjev za kredit od ${payload.borrowerName}`,
  credit_offer: (payload) => `Ponuda kredita od ${payload.lenderName}`,
  confederation_join: (payload) => `Zahtjev za pristup od ${payload.memberName}`,
  confederation_rights_demand: (payload) => `Zahtjev republike ${payload.memberName}`,
  exile_uprising_approval: (payload) => `Zahtjev za ustanak od ${payload.movementName}`,
  exile_unit_formation: (payload) => `Zahtjev za formiranje jedinice od ${payload.movementName}`
});

function push(texts, stateId, text) {
  texts.set(stateId, [...(texts.get(stateId) ?? []), text]);
}

async function answerDecisions(simulationId, consent, relationOf, texts, turnNumber) {
  for (const kind of Object.keys(DECISION_LABELS)) {
    for (const decision of await listOpenDecisionsByKind(simulationId, kind)) {
      const params = consent.get(decision.stateId);
      if (!params) continue;
      try {
        // Igrac-clanica jos glasa: odgovor konfederacije ceka sledeci potez (REQ-SW-733).
        if (kind === 'confederation_join' && await isWaitingForVotes(simulationId, decision, turnNumber)) {
          push(texts, decision.stateId, `${DECISION_LABELS[kind](decision.payload)}: ceka glasanje clanica`);
          continue;
        }
        const verdict = await decideDecision(simulationId, decision, params, relationOf);
        const extras = verdict.accept && verdict.counter ? verdict.counter : {};
        await answerPendingDecision(
          simulationId,
          decision.stateId,
          decision.id,
          verdict.accept ? 'confirm' : 'reject',
          `Ministar spoljnih poslova: ${verdict.reason}.`,
          extras
        );
        push(texts, decision.stateId, `${DECISION_LABELS[kind](decision.payload)}: ${verdict.accept ? 'prihvacen' : 'odbijen'} (${verdict.reason})`);
      } catch (error) {
        push(texts, decision.stateId, `${DECISION_LABELS[kind](decision.payload)}: greska (${error.message})`);
      }
    }
  }
  await answerIndependenceCrises(simulationId, consent, relationOf, (stateId, text) => push(texts, stateId, text));
}

async function answerAllianceCalls(simulationId, consent, relationOf, texts) {
  for (const offer of (await listPendingOffers(simulationId)).filter((entry) => entry.kind === 'alliance_call')) {
    const params = consent.get(offer.toStateId);
    if (!params) continue;
    const balances = await loadPotBalances(offer.toStateId);
    const verdict = decideAllianceCall({ relation: relationOf(offer.toStateId, offer.fromStateId), militaryBalance: balances?.[STATE_BUDGET.MILITARY] ?? 0 }, params);
    try {
      await answerDiplomacyOffer(simulationId, offer.id, verdict.accept ? 'accept' : 'reject');
      push(texts, offer.toStateId, `Poziv saveznika u rat (ponuda #${offer.id}): ${verdict.accept ? 'prihvacen' : 'odbijen'} (${verdict.reason})`);
    } catch (error) {
      push(texts, offer.toStateId, `Poziv saveznika u rat (ponuda #${offer.id}): ${error.message}`);
    }
  }
}

// Pregled opcije foreign.consent: kako bi ministar odgovorio na zahtjeve koji sada cekaju (REQ-SW-442).
async function planConsentPreview(world, params) {
  const relationOf = (left, right) => world.relationOf(left, right);
  const actions = [];
  for (const kind of Object.keys(DECISION_LABELS)) {
    for (const decision of (await listOpenDecisionsByKind(world.simulationId, kind)).filter((entry) => entry.stateId === world.stateId)) {
      const verdict = await decideDecision(world.simulationId, decision, params, relationOf);
      actions.push({ reason: `${DECISION_LABELS[kind](decision.payload)}: ${verdict.accept ? 'prihvatio bih' : 'odbio bih'} (${verdict.reason})` });
    }
  }
  const calls = (await listPendingOffers(world.simulationId)).filter((entry) => entry.kind === 'alliance_call' && entry.toStateId === world.stateId);
  for (const offer of calls) {
    const balances = await loadPotBalances(world.stateId);
    const verdict = decideAllianceCall({ relation: relationOf(world.stateId, offer.fromStateId), militaryBalance: balances?.[STATE_BUDGET.MILITARY] ?? 0 }, params);
    actions.push({ reason: `Poziv saveznika u rat: ${verdict.accept ? 'prihvatio bih' : 'odbio bih'} (${verdict.reason})` });
  }
  return { actions, skipped: [], notes: actions.length ? [] : ['Nema zahtjeva drugih drzava koji cekaju.'] };
}

async function applyForeignConsent(simulationId, { forceStateIds = null } = {}) {
  const consent = await loadConsentParams(simulationId, forceStateIds);
  if (!consent.size) return;
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const relationOf = relationLookup(await listRelationRows(simulationId));
  const texts = new Map();
  await answerDecisions(simulationId, consent, relationOf, texts, turnNumber);
  await answerAllianceCalls(simulationId, consent, relationOf, texts);
  // Prisilni odgovori AI drzava ne pisu drugi izvjestaj opcije u istom potezu.
  if (forceStateIds) return;
  for (const stateId of consent.keys()) {
    const actions = (texts.get(stateId) ?? []).map((text) => ({ text }));
    const plan = { available: 0, spent: 0, actions, skipped: actions.length ? [] : [{ text: 'Nema zahtjeva drugih drzava.' }] };
    const holderId = (await findPostHolder(stateId, 'foreign'))?.id ?? null;
    await insertMandateReport({ simulationId, stateId, post: 'foreign', optionKey: 'foreign.consent', turnNumber, holderId, plan });
  }
}

export { applyForeignConsent, planConsentPreview };
