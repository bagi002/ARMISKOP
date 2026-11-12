import { all, run } from '../config/database.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import {
  distributeWeaponStackAcrossUnits,
  findRequiredUnitTargetsForHolding
} from './simulationArmyStructureDistributionRepository.js';
import { findArmyDefaultGroupId } from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';

// Jedan servis predaje opreme vojsci (REQ-SW-164, REQ-SW-174): roba ulazi u vojsku tek placena i predata.
async function resolveDeliveryTarget(simulationId, contract) {
  if (!contract.armyId) return null;
  const [army] = await all('SELECT id, state_id FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, contract.armyId]);
  if (!army || Number(army.state_id) !== Number(contract.stateId)) return null;

  const [group] = contract.groupId
    ? await all('SELECT id, group_type FROM simulation_army_groups WHERE army_id = ? AND id = ?;', [contract.armyId, contract.groupId])
    : [];
  if (group) return { armyId: Number(army.id), groupId: Number(group.id), groupType: group.group_type, fallback: false };

  // Nestala jedinica: predaja ide u Rezervu (podrazumevanu grupu) iste vojske.
  const defaultGroupId = await findArmyDefaultGroupId(simulationId, contract.armyId);
  if (!defaultGroupId) return null;
  const [fallbackGroup] = await all('SELECT id, group_type FROM simulation_army_groups WHERE id = ?;', [defaultGroupId]);
  return { armyId: Number(army.id), groupId: Number(fallbackGroup.id), groupType: fallbackGroup.group_type, fallback: true };
}

// stats: tekuce statistike (sa stanjem), baseStats: specifikacija proizvoda, producedDate: datum proizvodnje serije.
function buildStackSignature(product, stats, baseStats, producedDate) {
  return resolveStackMergeSignature({
    market_weapon_id: null,
    name: product.name,
    category: product.category,
    attack: stats.attack,
    defense: stats.defense,
    health: stats.health,
    price: resolveWeaponPrice({ category: product.category, ...stats }),
    base_attack: baseStats.attack,
    base_defense: baseStats.defense,
    base_health: baseStats.health,
    purchase_year: producedDate.year,
    purchase_month: producedDate.month,
    refit_months: 0,
    modernization_level: 0
  });
}

// Rucna raspodela ugovora deli se redom po serijama proizvodnje; zbir po jedinici ostaje isti.
function splitManualDistribution(manual, parts) {
  const remaining = manual.map((item) => ({ groupId: Number(item.groupId), quantity: Number(item.quantity || 0) }));
  return parts.map((part) => {
    let need = Math.max(0, part.quantity);
    const chunk = [];
    for (const item of remaining) {
      if (need <= 0) break;
      const take = Math.min(need, item.quantity);
      if (take > 0) {
        chunk.push({ groupId: item.groupId, quantity: take });
        item.quantity -= take;
        need -= take;
      }
    }
    return chunk;
  });
}

function resolveManualChunks(contract, parts, units, target, useManualDistribution) {
  const manual = Array.isArray(contract.holdingDistribution) ? contract.holdingDistribution : null;
  if (!useManualDistribution || target.fallback || !manual) return null;
  const manualTotal = manual.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const partsTotal = parts.reduce((sum, part) => sum + Math.max(0, part.quantity), 0);
  if (manualTotal !== partsTotal || !manual.every((item) => units.includes(Number(item.groupId)))) return null;
  return splitManualDistribution(manual, parts);
}

// parts: [{ quantity, stats, producedDate }] - svaka serija proizvodnje postaje zaseban stack.
async function deliverToArmy(simulationId, contract, product, parts, { useManualDistribution }) {
  const target = await resolveDeliveryTarget(simulationId, contract);
  if (!target) return { delivered: false, reason: 'Ciljna vojska vise ne postoji; potrebno je izabrati novi cilj.' };

  const baseStats = { attack: product.attack, defense: product.defense, health: product.health };
  const units = target.groupType === 'holding' ? await findRequiredUnitTargetsForHolding(simulationId, target.armyId, target.groupId) : [];
  const manualChunks = target.groupType === 'holding' ? resolveManualChunks(contract, parts, units, target, useManualDistribution) : null;

  for (const [index, part] of parts.entries()) {
    if (part.quantity <= 0) continue;
    const signature = buildStackSignature(product, part.stats, baseStats, part.producedDate);

    if (target.groupType === 'holding') {
      await distributeWeaponStackAcrossUnits(simulationId, target.armyId, units, signature, part.quantity, manualChunks ? manualChunks[index] : null, { capacity: 'overflow' });
    } else {
      await upsertWeaponStackInGroup(simulationId, target.armyId, target.groupId, signature, part.quantity, { capacity: 'overflow' });
    }
  }

  return { delivered: true, target };
}

async function insertDeliveryRecord({ contractId, batchId, quantity, value, cost, turn, armyId, groupId }) {
  const result = await run(
    'INSERT OR IGNORE INTO simulation_procurement_deliveries (contract_id, batch_id, quantity, value, cost, turn, army_id, group_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
    [contractId, batchId, quantity, value, cost, turn, armyId, groupId]
  );
  return Number(result.changes) === 1;
}

// Postojeci korisnici: porodice koje je drzava dobila od firme.
async function listCustomerFamilies(companyId) {
  const rows = await all(
    `SELECT DISTINCT k.state_id, p.family FROM simulation_procurement_deliveries d
     INNER JOIN simulation_procurement_contracts k ON k.id = d.contract_id
     INNER JOIN simulation_company_products p ON p.id = k.product_id WHERE k.company_id = ?;`,
    [companyId]
  );
  const map = new Map();
  rows.forEach((row) => map.set(Number(row.state_id), [...(map.get(Number(row.state_id)) ?? []), row.family]));
  return map;
}

export { deliverToArmy, insertDeliveryRecord, listCustomerFamilies, splitManualDistribution };
