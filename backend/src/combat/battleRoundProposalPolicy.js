import { canonicalizeCombatNumber } from './combatCategories.js';
import { normalizeCarriedDamage, COMBAT_RULESET_VERSION } from './combatBalancePolicy.js';

// FNV-1a 32-bit: deterministican otisak stanja bitke iz kog je predlog kruga izracunat.
function hashText(text) {
  let hash = 0x811c9dc5;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
}

function resolveRoundSnapshotToken(battle, attackerStacks, defenderStacks) {
  const carry = normalizeCarriedDamage(battle.carriedDamage);
  const stackParts = [...attackerStacks.map((stack) => ['a', stack]), ...defenderStacks.map((stack) => ['d', stack])]
    .map(([side, stack]) =>
      [side, stack.stackId, stack.engagementId, stack.quantity, stack.attack, stack.defense, stack.health].join(':')
    )
    .sort();

  return hashText(
    [
      COMBAT_RULESET_VERSION,
      battle.id,
      battle.roundNumber ?? '',
      battle.frontPosition,
      battle.targetTerritory,
      battle.backlineTerritory,
      carry.attacker.air,
      carry.attacker.ground,
      carry.defender.air,
      carry.defender.ground,
      ...stackParts
    ].join('|')
  );
}

function sumProposedLossByStack(casualties) {
  const lossByStackId = new Map();

  for (const casualty of casualties) {
    lossByStackId.set(casualty.stackId, (lossByStackId.get(casualty.stackId) ?? 0) + casualty.lostQuantity);
  }

  return lossByStackId;
}

function buildSideLossLines(stacks, casualties) {
  const proposedLossByStackId = sumProposedLossByStack(casualties);

  return stacks.map((stack) => ({
    stackId: stack.stackId,
    engagementId: stack.engagementId,
    stateName: stack.stateName,
    armyName: stack.armyName,
    groupName: stack.groupName,
    isUnContingent: Boolean(stack.isUnContingent),
    weaponName: stack.name,
    category: stack.category,
    health: canonicalizeCombatNumber(stack.health),
    availableQuantity: Number(stack.quantity),
    proposedLostQuantity: proposedLossByStackId.get(stack.stackId) ?? 0
  }));
}

function buildSideProposal(combatPoints, stacks, losses) {
  return {
    airPoints: combatPoints.airPoints,
    groundPoints: combatPoints.groundPoints,
    nominalAirPoints: combatPoints.nominalAirPoints ?? combatPoints.airPoints,
    nominalGroundPoints: combatPoints.nominalGroundPoints ?? combatPoints.groundPoints,
    lossLines: buildSideLossLines(stacks, losses.casualties)
  };
}

// Predlog kruga: izracunat rezultat koji korisnik moze korigovati pre odobrenja.
// attacker.lossLines su gubici napadaca, defender.lossLines gubici odbrane.
function buildRoundProposal({ battle, attackerStacks, defenderStacks, roundResult }) {
  return {
    battleId: battle.id,
    snapshotToken: resolveRoundSnapshotToken(battle, attackerStacks, defenderStacks),
    targetTerritory: battle.targetTerritory,
    backlineTerritory: battle.backlineTerritory,
    frontPositionBefore: roundResult.frontPositionBefore,
    proposedFrontPositionAfter: roundResult.frontPositionAfter,
    proposedFrontShift: roundResult.frontShift,
    relativeAdvantage: roundResult.relativeAdvantage,
    proposedCompletionReason: roundResult.completionReason,
    fortune: roundResult.balance.fortune,
    attacker: buildSideProposal(roundResult.attacker.combatPoints, attackerStacks, roundResult.attacker.losses),
    defender: buildSideProposal(roundResult.defender.combatPoints, defenderStacks, roundResult.defender.losses)
  };
}

export { buildRoundProposal, resolveRoundSnapshotToken };
