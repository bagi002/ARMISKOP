import {
  PERCENT_STEP,
  distributeCategoryLoss,
  groupLossLinesByCategory,
  listCategoriesInOrder,
  resolveCategoryMaxPercent,
  resolveCategoryTarget
} from './battleRoundLossDistributionUi.js';

const roundCompletionLabels = {
  target_territory_taken: 'Zauzeta cijela ciljana teritorija',
  backline_territory_lost: 'Izgubljeno cijelo zaleđe',
  attacker_forces_destroyed: 'Uništene snage napadača',
  defender_forces_destroyed: 'Uništene snage odbrane',
  mutual_destruction: 'Obostrano uništenje snaga'
};
const roles = ['attacker', 'defender'];

function createBattleDraft(proposal) {
  const lossPercents = {};

  for (const role of roles) {
    lossPercents[role] = Object.fromEntries(
      [...groupLossLinesByCategory(proposal[role].lossLines).keys()].map((category) => [category, 100])
    );
  }

  return { frontPercent: 100, lossPercents };
}

function createApprovalDraft(proposals) {
  return Object.fromEntries(proposals.map((proposal) => [proposal.battleId, createBattleDraft(proposal)]));
}

function resetBattleDraft(draft, proposal) {
  return { ...draft, [proposal.battleId]: createBattleDraft(proposal) };
}

function clampPercent(value, maxPercent) {
  return Math.max(0, Math.min(maxPercent, value));
}

function resolveFrontShift(proposal) {
  return proposal.proposedFrontPositionAfter - proposal.frontPositionBefore;
}

function resolveFrontMaxPercent(proposal) {
  const shift = resolveFrontShift(proposal);

  if (shift === 0) {
    return 100;
  }

  const room = shift > 0 ? proposal.targetTerritory - proposal.frontPositionBefore : proposal.frontPositionBefore + proposal.backlineTerritory;
  return Math.ceil((room * 100) / Math.abs(shift) / PERCENT_STEP) * PERCENT_STEP;
}

function resolveDraftFront(proposal, frontPercent) {
  const position = proposal.frontPositionBefore + Math.round((resolveFrontShift(proposal) * frontPercent) / 100);
  return Math.max(-proposal.backlineTerritory, Math.min(proposal.targetTerritory, position));
}

function stepLossPercent(draft, proposal, role, category, delta) {
  const battleDraft = draft[proposal.battleId];
  const group = groupLossLinesByCategory(proposal[role].lossLines).get(category);
  const nextPercent = clampPercent(battleDraft.lossPercents[role][category] + delta, resolveCategoryMaxPercent(group));
  const lossPercents = { ...battleDraft.lossPercents, [role]: { ...battleDraft.lossPercents[role], [category]: nextPercent } };

  return { ...draft, [proposal.battleId]: { ...battleDraft, lossPercents } };
}

function stepFrontPercent(draft, proposal, delta) {
  const battleDraft = draft[proposal.battleId];
  const frontPercent = clampPercent(battleDraft.frontPercent + delta, resolveFrontMaxPercent(proposal));

  return { ...draft, [proposal.battleId]: { ...battleDraft, frontPercent } };
}

function summarizeRoleCategory(group, percent) {
  if (!group) {
    return null;
  }

  return {
    available: group.available,
    proposed: group.proposed,
    lost: resolveCategoryTarget(group, percent),
    percent,
    maxPercent: resolveCategoryMaxPercent(group),
    canAdjust: group.proposed > 0
  };
}

function resolveCompletionReason(proposal, front, attackerRemaining, defenderRemaining) {
  if (attackerRemaining === 0 && defenderRemaining === 0) return 'mutual_destruction';
  if (attackerRemaining === 0) return 'attacker_forces_destroyed';
  if (defenderRemaining === 0) return 'defender_forces_destroyed';
  if (front >= proposal.targetTerritory) return 'target_territory_taken';
  if (front <= -proposal.backlineTerritory) return 'backline_territory_lost';
  return null;
}

// Pregled nacrta po kategorijama: predlog, odobreno, procenat i posledica po bitku.
function resolveDraftBattleSummary(proposal, battleDraft) {
  const groups = { attacker: groupLossLinesByCategory(proposal.attacker.lossLines), defender: groupLossLinesByCategory(proposal.defender.lossLines) };
  const categories = listCategoriesInOrder(groups.attacker, groups.defender).map((category) => {
    const anyGroup = groups.attacker.get(category) ?? groups.defender.get(category);

    return {
      category,
      label: anyGroup.label,
      attacker: summarizeRoleCategory(groups.attacker.get(category), battleDraft.lossPercents.attacker[category]),
      defender: summarizeRoleCategory(groups.defender.get(category), battleDraft.lossPercents.defender[category])
    };
  });
  const totals = Object.fromEntries(
    roles.map((role) => {
      const rows = categories.map((row) => row[role]).filter(Boolean);
      const lostQuantity = rows.reduce((total, row) => total + row.lost, 0);
      const available = rows.reduce((total, row) => total + row.available, 0);

      return [role, { lostQuantity, proposedQuantity: rows.reduce((total, row) => total + row.proposed, 0), remainingQuantity: available - lostQuantity }];
    })
  );
  const frontPositionAfter = resolveDraftFront(proposal, battleDraft.frontPercent);
  const completionReason = resolveCompletionReason(proposal, frontPositionAfter, totals.attacker.remainingQuantity, totals.defender.remainingQuantity);
  const isAdjusted =
    battleDraft.frontPercent !== 100 ||
    roles.some((role) => Object.values(battleDraft.lossPercents[role]).some((percent) => percent !== 100));

  return {
    categories,
    attacker: totals.attacker,
    defender: totals.defender,
    frontPercent: battleDraft.frontPercent,
    frontMaxPercent: resolveFrontMaxPercent(proposal),
    proposedFrontShift: resolveFrontShift(proposal),
    frontPositionAfter,
    frontShift: frontPositionAfter - proposal.frontPositionBefore,
    completionReason,
    completionLabel: completionReason ? roundCompletionLabels[completionReason] : null,
    isAdjusted
  };
}

function validateApprovalDraft(proposals, draft) {
  const missing = proposals.find((proposal) => !draft[proposal.battleId]);
  return missing ? `${missing.battleName}: nedostaje nacrt obračuna.` : '';
}

function buildSideLossPayload(lossLines, lossPercents) {
  const payload = [];

  for (const [category, group] of groupLossLinesByCategory(lossLines)) {
    const allocation = distributeCategoryLoss(group.lines, resolveCategoryTarget(group, lossPercents[category] ?? 100));

    for (const line of group.lines) {
      payload.push({ stackId: line.stackId, lostQuantity: allocation.get(line.stackId) ?? 0 });
    }
  }

  return payload;
}

function buildNextTurnPayload(proposals, draft) {
  return {
    battleRounds: proposals.map((proposal) => {
      const battleDraft = draft[proposal.battleId];

      return {
        battleId: proposal.battleId,
        snapshotToken: proposal.snapshotToken,
        frontPositionAfter: resolveDraftFront(proposal, battleDraft.frontPercent),
        attackerLosses: buildSideLossPayload(proposal.attacker.lossLines, battleDraft.lossPercents.attacker),
        defenderLosses: buildSideLossPayload(proposal.defender.lossLines, battleDraft.lossPercents.defender)
      };
    })
  };
}

export {
  PERCENT_STEP,
  buildNextTurnPayload,
  createApprovalDraft,
  resetBattleDraft,
  resolveDraftBattleSummary,
  stepFrontPercent,
  stepLossPercent,
  validateApprovalDraft
};
