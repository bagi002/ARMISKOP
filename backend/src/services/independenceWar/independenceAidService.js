import {
  INDEPENDENCE_AID,
  describeAidPackage,
  isAidEligible,
  resolveAidIntensity
} from '../../../../shared/diplomacy/independenceAidPolicy.js';
import { adjustRelation, applyDiplomacyEvent, loadRelationLookup } from '../../repositories/diplomacy/relationRepository.js';
import {
  listConsentStateIds,
  listRegularStateIds,
  listStatesAtWar
} from '../../repositories/independenceWar/independenceAidSupportRepository.js';
import { loadIndependenceWarRules } from '../../repositories/independenceWar/independenceWarRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { resolveMoneyAidAmount, sendMoneyAid, sendVolunteers, sendWeaponAid } from './independenceAidTransfers.js';

// Pomoc trecih drzava u ratovima za nezavisnost i ustancima (REQ-SW-907). Svaka AI drzava (ili drzava sa
// ukljucenom saglasnoscu ministra spoljnih poslova) koja nije u ratu bira najvise jedan paket po potezu:
// stranu kojoj je najbliza, ako je odnos bar 40 i bar 20 bolji nego sa protivnikom te strane.

function supportOptions(rule, supporterId, relationOf) {
  if (rule.allowed.has(supporterId)) return [];
  const sides = [[rule.rebelStateId, rule.parentStateId], [rule.parentStateId, rule.rebelStateId]];
  return sides
    .map(([recipientId, opponentId]) => ({
      rule, recipientId, opponentId,
      relation: relationOf(supporterId, recipientId),
      opponentRelation: relationOf(supporterId, opponentId)
    }))
    .filter((option) => isAidEligible({ relationToRecipient: option.relation, relationToOpponent: option.opponentRelation }));
}

// Najbolji primalac za posiljaoca: najveci odnos, pa stariji rat.
function pickSupport(rules, supporterId, relationOf) {
  const options = [...rules.values()].flatMap((rule) => supportOptions(rule, supporterId, relationOf));
  options.sort((left, right) => right.relation - left.relation || left.rule.warId - right.rule.warId);
  return options[0] ?? null;
}

async function listDeciders(simulationId) {
  const deciders = new Set(await listAiControlledStateIds(simulationId));
  (await listConsentStateIds(simulationId)).forEach((id) => deciders.add(id));
  const regular = await listRegularStateIds(simulationId);
  const atWar = await listStatesAtWar(simulationId);
  return [...deciders].filter((id) => regular.has(id) && !atWar.has(id)).sort((left, right) => left - right);
}

async function recordAid(simulationId, turn, supporterId, pick, aid) {
  const summary = describeAidPackage(aid);
  if (!summary) return false;
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: supporterId, stateBId: pick.recipientId, kind: 'independence_aid',
    relationDelta: INDEPENDENCE_AID.relationBonus,
    note: `Pomoc u ratu "${pick.rule.warName}": ${summary}`, refKey: `independence_aid:${pick.rule.warId}:${supporterId}:${turn}`
  });
  await adjustRelation(simulationId, supporterId, pick.opponentId, INDEPENDENCE_AID.opponentRelationPenalty, turn);
  return true;
}

// Dobrovoljci imaju sopstvenu transakciju, pa se upisuju odmah: drugi bataljon u isti rat ne ide.
async function sendVolunteerUnit(simulationId, turn, args, pick) {
  const unit = await sendVolunteers(simulationId, args);
  if (!unit) return null;
  const label = `${unit.name}, ${unit.personnel} ljudi`;
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: args.supporterId, stateBId: pick.recipientId, kind: 'independence_volunteers',
    note: `Dobrovoljci u ratu "${pick.rule.warName}": ${label}`, refKey: `independence_volunteers:${pick.rule.warId}:${args.supporterId}`
  });
  return label;
}

async function sendAidPackage(simulationId, turn, supporterId, pick) {
  const args = { warId: pick.rule.warId, supporterId, recipientId: pick.recipientId, intensity: resolveAidIntensity(pick.relation), relation: pick.relation };
  const volunteers = await sendVolunteerUnit(simulationId, turn, args, pick);
  const moneyAmount = await resolveMoneyAidAmount(simulationId, args);
  return withTransaction(async () => {
    const money = await sendMoneyAid(simulationId, args, moneyAmount);
    const weapons = await sendWeaponAid(simulationId, args);
    const aid = { money, weapons, volunteers };
    return (await recordAid(simulationId, turn, supporterId, pick, aid)) ? { supporterId, recipientId: pick.recipientId, warId: pick.rule.warId, ...aid } : null;
  });
}

async function applyIndependenceAidTurn(simulationId) {
  const rules = await loadIndependenceWarRules(simulationId);
  if (rules.size === 0) return [];
  const relationOf = await loadRelationLookup(simulationId);
  const turn = await findSimulationTurnNumber(simulationId);
  const sent = [];
  for (const supporterId of await listDeciders(simulationId)) {
    const pick = pickSupport(rules, supporterId, relationOf);
    if (!pick) continue;
    try {
      const result = await sendAidPackage(simulationId, turn, supporterId, pick);
      if (result) sent.push(result);
    } catch (error) {
      console.error(`Pomoc u ratu za nezavisnost (drzava ${supporterId}):`, error.message);
    }
  }
  return sent;
}

export { applyIndependenceAidTurn, pickSupport };
