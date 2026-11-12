import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { resolveBaseStats } from '../models/weaponAgingPolicy.js';
import { all, run } from '../config/database.js';
import {
  STACK_MERGE_DECIMAL_PLACES,
  normalizeStackMergeNumber
} from '../models/armyWeaponStackMergeModel.js';
import { resolveTransitForTarget } from './simulationArmyReserveRepository.js';
import {
  capacityExceededError,
  findArmyReserveGroupId,
  resolveGroupCapacity
} from './simulationArmyCapacityRepository.js';

function normalizeOptionalInteger(value) {
  return value === null || value === undefined ? null : Number(value);
}

function normalizeStackMergeSignature(stackSignature) {
  const normalized = {
    ...stackSignature,
    attack: normalizeStackMergeNumber(stackSignature.attack),
    defense: normalizeStackMergeNumber(stackSignature.defense),
    health: normalizeStackMergeNumber(stackSignature.health),
    baseAttack: normalizeStackMergeNumber(stackSignature.baseAttack ?? stackSignature.attack),
    baseDefense: normalizeStackMergeNumber(stackSignature.baseDefense ?? stackSignature.defense),
    baseHealth: normalizeStackMergeNumber(stackSignature.baseHealth ?? stackSignature.health),
    purchaseMonth: normalizeOptionalInteger(stackSignature.purchaseMonth),
    refitMonths: Math.max(0, Number(stackSignature.refitMonths ?? 0) || 0),
    reserveWearMonths: normalizeStackMergeNumber(Math.max(0, Number(stackSignature.reserveWearMonths ?? 0) || 0)),
    transitKind: stackSignature.transitKind || null,
    transitReadyTurn: stackSignature.transitKind ? normalizeOptionalInteger(stackSignature.transitReadyTurn) : null
  };
  return { ...normalized, price: resolveWeaponPrice(normalized) };
}

function resolveStackMergeSignature(stack) {
  const baseStats = resolveBaseStats(stack);

  return normalizeStackMergeSignature({
    marketWeaponId: stack.market_weapon_id ?? null,
    name: stack.name,
    category: stack.category,
    attack: stack.attack,
    defense: stack.defense,
    health: stack.health,
    price: stack.price,
    baseAttack: baseStats.attack,
    baseDefense: baseStats.defense,
    baseHealth: baseStats.health,
    purchaseYear: stack.purchase_year ?? null,
    purchaseMonth: stack.purchase_month ?? null,
    refitMonths: stack.refit_months ?? 0,
    reserveWearMonths: stack.reserve_wear_months ?? 0,
    transitKind: stack.transit_kind ?? null,
    transitReadyTurn: stack.transit_ready_turn ?? null,
    modernizationLevel: Number(stack.modernization_level ?? 0)
  });
}

// transitSource ({ zone, currentTurn }) znaci premestanje: prelazak granice zone traje (REQ-SW-267, REQ-SW-268).
async function applyReserveTransitToSignature(simulationId, armyId, groupId, signature) {
  const { transitSource, ...rest } = signature;
  if (!transitSource) return rest;
  const transit = await resolveTransitForTarget(simulationId, armyId, groupId, transitSource);
  return transit ? { ...rest, transitKind: transit.kind, transitReadyTurn: transit.readyTurn } : rest;
}

async function findMergeableWeaponStack(simulationId, armyId, groupId, stackSignature, excludeStackId = 0) {
  const [existingRow] = await all(
    `
      SELECT id, quantity
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ?
        AND army_id = ?
        AND group_id = ?
        AND id <> ?
        AND COALESCE(market_weapon_id, 0) = COALESCE(?, 0)
        AND name = ?
        AND category = ?
        AND ROUND(attack, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND ROUND(defense, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND ROUND(health, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND ROUND(price, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND COALESCE(purchase_year, 0) = COALESCE(?, 0)
        AND COALESCE(purchase_month, 0) = COALESCE(?, 0)
        AND COALESCE(refit_months, 0) = ?
        AND ROUND(COALESCE(reserve_wear_months, 0), ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND COALESCE(transit_kind, '') = COALESCE(?, '')
        AND COALESCE(transit_ready_turn, 0) = COALESCE(?, 0)
        AND modernization_level = ?
      LIMIT 1;
    `,
    [
      simulationId,
      armyId,
      groupId,
      excludeStackId,
      stackSignature.marketWeaponId,
      stackSignature.name,
      stackSignature.category,
      stackSignature.attack,
      stackSignature.defense,
      stackSignature.health,
      normalizeStackMergeNumber(stackSignature.price),
      stackSignature.purchaseYear,
      stackSignature.purchaseMonth,
      stackSignature.refitMonths,
      stackSignature.reserveWearMonths,
      stackSignature.transitKind,
      stackSignature.transitReadyTurn,
      stackSignature.modernizationLevel
    ]
  );

  return existingRow ?? null;
}

// capacity (REQ-SW-318): strict odbija unos preko formacijske tablice, overflow salje visak u Rezervu vojske,
// skip ne provjerava (kolicina se ne mijenja, npr. modernizacija).
async function upsertWeaponStackInGroup(simulationId, armyId, groupId, stackSignature, quantity, { capacity = 'strict' } = {}) {
  if (capacity === 'skip') return insertOrMergeWeaponStack(simulationId, armyId, groupId, stackSignature, quantity);
  const { row, capacity: limits, counts } = await resolveGroupCapacity(simulationId, armyId, groupId);
  if (!limits) return insertOrMergeWeaponStack(simulationId, armyId, groupId, stackSignature, quantity);
  const free = Math.max(0, (limits[stackSignature.category] ?? 0) - (counts.get(stackSignature.category) ?? 0));
  if (quantity <= free) return insertOrMergeWeaponStack(simulationId, armyId, groupId, stackSignature, quantity);
  const reserveGroupId = capacity === 'overflow' ? await findArmyReserveGroupId(simulationId, armyId) : null;
  if (!reserveGroupId) throw capacityExceededError(row?.name, stackSignature.category, free);
  const fittedId = free > 0 ? await insertOrMergeWeaponStack(simulationId, armyId, groupId, stackSignature, free) : null;
  const reserveId = await insertOrMergeWeaponStack(simulationId, armyId, reserveGroupId, stackSignature, quantity - free);
  return fittedId ?? reserveId;
}

async function insertOrMergeWeaponStack(simulationId, armyId, groupId, stackSignature, quantity) {
  const signature = normalizeStackMergeSignature(
    await applyReserveTransitToSignature(simulationId, armyId, groupId, stackSignature)
  );
  const existingRow = await findMergeableWeaponStack(simulationId, armyId, groupId, signature);

  if (existingRow) {
    await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity + ? WHERE id = ?;', [quantity, existingRow.id]);
    return Number(existingRow.id);
  }

  const insertResult = await run(
    `
      INSERT INTO simulation_army_weapon_stacks (
        simulation_id, army_id, group_id, market_weapon_id, name, category,
        attack, defense, health, price, quantity,
        purchase_year, purchase_month, modernization_level,
        base_attack, base_defense, base_health, refit_months,
        reserve_wear_months, transit_kind, transit_ready_turn
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      armyId,
      groupId,
      signature.marketWeaponId,
      signature.name,
      signature.category,
      signature.attack,
      signature.defense,
      signature.health,
      signature.price,
      quantity,
      signature.purchaseYear,
      signature.purchaseMonth,
      signature.modernizationLevel,
      signature.baseAttack,
      signature.baseDefense,
      signature.baseHealth,
      signature.refitMonths,
      signature.reserveWearMonths,
      signature.transitKind,
      signature.transitReadyTurn
    ]
  );

  return Number(insertResult.lastID);
}

export {
  findMergeableWeaponStack,
  insertOrMergeWeaponStack,
  normalizeStackMergeNumber,
  normalizeStackMergeSignature,
  resolveStackMergeSignature,
  upsertWeaponStackInGroup
};
