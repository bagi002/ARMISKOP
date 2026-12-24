import { normalizeDefeatedFront } from './territoryPolicy.js';
import { resolveCarriedDamageAfterRound } from './combatBalancePolicy.js';
import { rebuildSideLosses } from './battleRoundLossRebuild.js';
import { resolveAutomaticCompletion } from './battleRoundResolver.js';

class RoundAdjustmentError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'RoundAdjustmentError';
    this.code = code;
  }
}

function sumLossByStackId(casualties) {
  const lossByStackId = new Map();

  for (const casualty of casualties) {
    lossByStackId.set(Number(casualty.stackId), (lossByStackId.get(Number(casualty.stackId)) ?? 0) + casualty.lostQuantity);
  }

  return lossByStackId;
}

// Stack koji nije naveden u odobrenju zadrzava predlozeni gubitak.
function resolveApprovedLosses(stacks, requestedLosses, proposedLosses, sideLabel) {
  const requestedByStackId = new Map((requestedLosses ?? []).map((entry) => [Number(entry.stackId), entry.lostQuantity]));
  const proposedByStackId = sumLossByStackId(proposedLosses.casualties);
  const knownStackIds = new Set(stacks.map((stack) => Number(stack.stackId)));

  for (const stackId of requestedByStackId.keys()) {
    if (!knownStackIds.has(stackId)) {
      throw new RoundAdjustmentError(`${sideLabel}: stack ${stackId} nije angažovan u ovoj bitci.`, 'round_loss_unknown_stack');
    }
  }

  return new Map(
    stacks.map((stack) => {
      const stackId = Number(stack.stackId);
      const lostQuantity = Number(
        requestedByStackId.has(stackId) ? requestedByStackId.get(stackId) : proposedByStackId.get(stackId) ?? 0
      );

      if (!Number.isInteger(lostQuantity) || lostQuantity < 0 || lostQuantity > Number(stack.quantity)) {
        throw new RoundAdjustmentError(
          `${sideLabel}: gubitak za "${stack.name}" mora biti cijeli broj od 0 do ${stack.quantity}.`,
          'round_loss_out_of_range'
        );
      }

      return [Number(stack.stackId), lostQuantity];
    })
  );
}

function resolveApprovedFront(battle, frontPositionAfter) {
  const front = Number(frontPositionAfter);

  if (!Number.isInteger(front) || front < -battle.backlineTerritory || front > battle.targetTerritory) {
    throw new RoundAdjustmentError(
      `Linija fronta mora biti cijeli broj od -${battle.backlineTerritory} do ${battle.targetTerritory} km².`,
      'round_front_out_of_range'
    );
  }

  return front;
}

function isSameLossPlan(stacks, approvedLossByStackId, proposedLosses) {
  const proposedByStackId = sumLossByStackId(proposedLosses.casualties);

  return stacks.every(
    (stack) =>
      (approvedLossByStackId.get(Number(stack.stackId)) ?? 0) === (proposedByStackId.get(Number(stack.stackId)) ?? 0)
  );
}

// Primenjuje korisnicki odobrene gubitke i liniju fronta na izracunat rezultat kruga.
function applyRoundAdjustments({ battle, attackerStacks, defenderStacks, roundResult, approval }) {
  const attackerLosses = resolveApprovedLosses(
    attackerStacks,
    approval.attackerLosses,
    roundResult.attacker.losses,
    'Napadač'
  );
  const defenderLosses = resolveApprovedLosses(
    defenderStacks,
    approval.defenderLosses,
    roundResult.defender.losses,
    'Odbrana'
  );
  // Bitka susreta nema liniju fronta (REQ-SW-354): odobravaju se samo gubici.
  let frontPositionAfter = battle.mode === 'contact'
    ? roundResult.frontPositionAfter
    : resolveApprovedFront(battle, approval.frontPositionAfter);
  const manuallyAdjusted =
    frontPositionAfter !== roundResult.frontPositionAfter ||
    !isSameLossPlan(attackerStacks, attackerLosses, roundResult.attacker.losses) ||
    !isSameLossPlan(defenderStacks, defenderLosses, roundResult.defender.losses);

  if (!manuallyAdjusted) {
    return { ...roundResult, balance: { ...roundResult.balance, manuallyAdjusted: false } };
  }

  const attacker = rebuildSideLosses(attackerStacks, attackerLosses, roundResult.attacker.losses);
  const defender = rebuildSideLosses(defenderStacks, defenderLosses, roundResult.defender.losses);
  const attackerWiped = attacker.survivingStacks.length === 0;
  const defenderWiped = defender.survivingStacks.length === 0;
  const frontManuallyAdjusted = frontPositionAfter !== roundResult.frontPositionAfter;
  const completionReason = resolveAutomaticCompletion({ frontPosition: frontPositionAfter, battle, attackerWiped, defenderWiped });
  if (!frontManuallyAdjusted) frontPositionAfter = normalizeDefeatedFront(frontPositionAfter, completionReason);


  return {
    ...roundResult,
    attacker: { ...roundResult.attacker, losses: attacker, survivingStacks: attacker.survivingStacks, wiped: attackerWiped },
    defender: { ...roundResult.defender, losses: defender, survivingStacks: defender.survivingStacks, wiped: defenderWiped },
    frontShift: frontPositionAfter - roundResult.frontPositionBefore,
    frontPositionAfter,
    completionReason,
    balance: {
      ...roundResult.balance,
      carryOut: {
        attacker: resolveCarriedDamageAfterRound(defender),
        defender: resolveCarriedDamageAfterRound(attacker)
      },
      manuallyAdjusted: true,
      frontManuallyAdjusted
    }
  };
}

export { RoundAdjustmentError, applyRoundAdjustments };
