import { all } from '../config/database.js';
import { parseBlockedCategories } from './simulationUnSharedRepository.js';

function createDefaultPolicy() {
  return {
    marketPurchaseBan: false,
    blockedCategories: [],
    unTaxPercent: 0
  };
}

function applyRestrictionsToPolicy(policy, restrictionPatch) {
  if (Number(restrictionPatch.marketPurchaseBan ?? 0) === 1) {
    policy.marketPurchaseBan = true;
  }

  for (const categoryValue of parseBlockedCategories(restrictionPatch.blockedCategories)) {
    policy.blockedCategoriesSet.add(categoryValue);
  }

  const taxPercent = restrictionPatch.unTaxPercent === null ? null : Number(restrictionPatch.unTaxPercent);

  if (Number.isFinite(taxPercent) && taxPercent >= 0) {
    policy.unTaxPercent = Math.max(policy.unTaxPercent, taxPercent);
  }
}

async function resolveConditionMetrics(simulationId, stateId) {
  const [stateSnapshotRow] = await all(
    `
      SELECT territories
      FROM simulation_states
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, stateId]
  );

  const [armyPointsRow] = await all(
    `
      SELECT COALESCE(SUM(((aws.attack + aws.defense + aws.health) / 3.0) * aws.quantity), 0) AS army_points
      FROM simulation_armies sa
      LEFT JOIN simulation_army_weapon_stacks aws
        ON aws.simulation_id = sa.simulation_id
        AND aws.army_id = sa.id
      WHERE sa.simulation_id = ? AND sa.state_id = ?;
    `,
    [simulationId, stateId]
  );

  const categoryQuantityRows = await all(
    `
      SELECT aws.category, COALESCE(SUM(aws.quantity), 0) AS quantity
      FROM simulation_armies sa
      LEFT JOIN simulation_army_weapon_stacks aws
        ON aws.simulation_id = sa.simulation_id
        AND aws.army_id = sa.id
      WHERE sa.simulation_id = ? AND sa.state_id = ?
      GROUP BY aws.category;
    `,
    [simulationId, stateId]
  );

  return {
    territory: Number(stateSnapshotRow?.territories ?? 0),
    armyPoints: Number(armyPointsRow?.army_points ?? 0),
    categoryQuantities: new Map(categoryQuantityRows.map((row) => [row.category, Number(row.quantity ?? 0)]))
  };
}

function isResolutionConditionMet(resolutionRow, conditionMetrics) {
  const threshold = Number(resolutionRow.condition_threshold);

  if (!Number.isFinite(threshold)) {
    return false;
  }

  if (resolutionRow.condition_type === 'territory_max') {
    return conditionMetrics.territory > threshold;
  }

  if (resolutionRow.condition_type === 'army_points_max') {
    return conditionMetrics.armyPoints > threshold;
  }

  if (resolutionRow.condition_type === 'category_quantity_max') {
    const categoryKey = String(resolutionRow.condition_category ?? '').trim();
    const quantity = conditionMetrics.categoryQuantities.get(categoryKey) ?? 0;
    return quantity > threshold;
  }

  return false;
}

async function resolveUnPolicyForMemberState(simulationId, stateId) {
  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow) {
    return createDefaultPolicy();
  }

  const adoptedResolutionRows = await all(
    `
      SELECT
        condition_type,
        condition_category,
        condition_threshold,
        base_market_purchase_ban,
        base_blocked_categories,
        base_un_tax_percent,
        conditional_market_purchase_ban,
        conditional_blocked_categories,
        conditional_un_tax_percent
      FROM simulation_un_resolutions
      WHERE simulation_id = ?
        AND status = 'adopted'
        AND (target_scope = 'global' OR target_state_id = ?)
      ORDER BY resolution_number ASC, id ASC;
    `,
    [simulationId, stateId]
  );

  if (adoptedResolutionRows.length === 0) {
    return createDefaultPolicy();
  }

  const policy = {
    marketPurchaseBan: false,
    blockedCategoriesSet: new Set(),
    unTaxPercent: 0
  };
  const conditionMetrics = await resolveConditionMetrics(simulationId, stateId);

  for (const resolutionRow of adoptedResolutionRows) {
    applyRestrictionsToPolicy(policy, {
      marketPurchaseBan: resolutionRow.base_market_purchase_ban,
      blockedCategories: resolutionRow.base_blocked_categories,
      unTaxPercent: resolutionRow.base_un_tax_percent
    });

    if (resolutionRow.condition_type && isResolutionConditionMet(resolutionRow, conditionMetrics)) {
      applyRestrictionsToPolicy(policy, {
        marketPurchaseBan: resolutionRow.conditional_market_purchase_ban,
        blockedCategories: resolutionRow.conditional_blocked_categories,
        unTaxPercent: resolutionRow.conditional_un_tax_percent
      });
    }
  }

  return {
    marketPurchaseBan: policy.marketPurchaseBan,
    blockedCategories: [...policy.blockedCategoriesSet],
    unTaxPercent: policy.unTaxPercent
  };
}

async function resolveUnPurchaseRestrictionForState(simulationId, stateId, marketCategory) {
  const policy = await resolveUnPolicyForMemberState(simulationId, stateId);

  if (policy.marketPurchaseBan) {
    return {
      isBlocked: true,
      message: 'UN rezolucije zabranjuju kupovinu naoruzanja sa marketa za ovu drzavu.'
    };
  }

  if (policy.blockedCategories.includes(marketCategory)) {
    return {
      isBlocked: true,
      message: 'UN rezolucije zabranjuju kupovinu ove kategorije naoruzanja za ovu drzavu.'
    };
  }

  return {
    isBlocked: false,
    message: ''
  };
}

export { resolveUnPolicyForMemberState, resolveUnPurchaseRestrictionForState };
