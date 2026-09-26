import { canonicalizeCombatNumber, groundFundTargetCategories, resolveWeaponQuality } from './combatCategories.js';
import { resolveTargetPointCost } from './combatBalancePolicy.js';

// Korisnicki korigovan gubitak stacka zadrzava predlozenu AIR/GROUND raspodelu koliko je moguce,
// a visak ide u domen koji tu kategoriju moze pogoditi.
function splitLossByDomain(stack, lostQuantity, proposedCasualties) {
  const proposedByDomain = { air: 0, ground: 0 };

  for (const casualty of proposedCasualties) {
    if (casualty.stackId === stack.stackId) {
      proposedByDomain[casualty.domain] += casualty.lostQuantity;
    }
  }

  const air = Math.min(lostQuantity, proposedByDomain.air);
  const ground = Math.min(lostQuantity - air, proposedByDomain.ground);
  const extra = lostQuantity - air - ground;
  const extraDomain = groundFundTargetCategories.has(stack.category) ? 'ground' : 'air';

  return {
    air: air + (extraDomain === 'air' ? extra : 0),
    ground: ground + (extraDomain === 'ground' ? extra : 0)
  };
}

function buildCasualty(stack, domain, lostQuantity, destructionOrder) {
  const quality = resolveWeaponQuality(stack);

  return {
    engagementId: stack.engagementId,
    participantId: stack.participantId,
    stateId: stack.stateId ?? null,
    stateName: stack.stateName,
    armyId: stack.armyId ?? null,
    armyName: stack.armyName,
    groupId: stack.groupId ?? null,
    groupName: stack.groupName,
    isUnContingent: Boolean(stack.isUnContingent),
    stackId: stack.stackId ?? null,
    weaponName: stack.name,
    category: stack.category,
    lostQuantity,
    unitHealth: canonicalizeCombatNumber(stack.health),
    unitPoints: quality,
    pointsLost: canonicalizeCombatNumber(quality * lostQuantity),
    domain,
    destructionOrder
  };
}

function rebuildSideLosses(stacks, approvedLossByStackId, proposedLosses) {
  const casualties = [];
  const spent = { air: 0, ground: 0 };

  for (const stack of stacks) {
    const lostQuantity = approvedLossByStackId.get(Number(stack.stackId)) ?? 0;

    if (lostQuantity === 0) {
      continue;
    }

    const byDomain = splitLossByDomain(stack, lostQuantity, proposedLosses.casualties);

    for (const domain of ['air', 'ground']) {
      if (byDomain[domain] > 0) {
        casualties.push(buildCasualty(stack, domain, byDomain[domain], casualties.length + 1));
        spent[domain] = canonicalizeCombatNumber(spent[domain] + byDomain[domain] * resolveTargetPointCost(stack, domain));
      }
    }
  }

  const airFund = canonicalizeCombatNumber(proposedLosses.airPointsSpent + proposedLosses.airPointsExpired);
  const groundFund = canonicalizeCombatNumber(proposedLosses.groundPointsSpent + proposedLosses.groundPointsExpired);

  return {
    ...proposedLosses,
    casualties,
    destructionLog: casualties.map((casualty) => ({ ...casualty, order: casualty.destructionOrder, manual: true })),
    survivingStacks: stacks
      .map((stack) => ({ ...stack, quantity: Number(stack.quantity) - (approvedLossByStackId.get(Number(stack.stackId)) ?? 0) }))
      .filter((stack) => stack.quantity > 0),
    airPointsSpent: spent.air,
    groundPointsSpent: spent.ground,
    airPointsExpired: canonicalizeCombatNumber(Math.max(0, airFund - spent.air)),
    groundPointsExpired: canonicalizeCombatNumber(Math.max(0, groundFund - spent.ground))
  };
}

export { rebuildSideLosses };
