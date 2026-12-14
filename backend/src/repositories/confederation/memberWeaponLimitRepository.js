import { all } from '../../config/database.js';
import { resolveWeaponDenial, resolveWeaponRoom } from '../../../../shared/confederation/weaponLimitPolicy.js';
import { findMemberRules } from './confederationRulesRepository.js';

// Limiti KF po tipu naoruzanja clanice (REQ-SW-754): provjera pri nabavci i prenosu iz druge drzave.
// Zateceno naoruzanje iznad limita ostaje; zabranjen je samo novi priliv.

function addRows(target, rows) {
  rows.forEach((row) => { target[row.category] = (target[row.category] ?? 0) + (Number(row.quantity) || 0); });
  return target;
}

async function countStateWeapons(simulationId, stateId) {
  return addRows({}, await all(
    `SELECT w.category, SUM(w.quantity) AS quantity FROM simulation_army_weapon_stacks w
       INNER JOIN simulation_armies a ON a.id = w.army_id
      WHERE a.simulation_id = ? AND a.state_id = ? GROUP BY w.category;`,
    [simulationId, stateId]
  ));
}

// U vojskama + neisporucene serije potpisanih ugovora.
async function countCommittedWeapons(simulationId, stateId) {
  const held = await countStateWeapons(simulationId, stateId);
  return addRows(held, await all(
    `SELECT p.category, SUM(b.quantity) AS quantity FROM simulation_procurement_batches b
       INNER JOIN simulation_procurement_contracts c ON c.id = b.contract_id
       INNER JOIN simulation_company_products p ON p.id = c.product_id
      WHERE c.simulation_id = ? AND c.state_id = ? AND b.status <> 'delivered' AND c.status NOT IN ('completed', 'cancelled')
      GROUP BY p.category;`,
    [simulationId, stateId]
  ));
}

// { kategorija: komada } koje clanica jos smije da pribavi; null = nije clanica ili nema limita.
async function loadStateWeaponRoom(simulationId, stateId) {
  const rules = await findMemberRules(simulationId, stateId);
  if (!rules || resolveWeaponRoom(rules) === null) return null;
  return resolveWeaponRoom(rules, await countCommittedWeapons(simulationId, stateId));
}

// added: { kategorija: komada }.
async function ensureWeaponsAllowedByConfederation(simulationId, stateId, added) {
  const rules = await findMemberRules(simulationId, stateId);
  if (!rules || resolveWeaponRoom(rules) === null) return;
  const held = await countCommittedWeapons(simulationId, stateId);
  for (const [category, quantity] of Object.entries(added)) {
    if (!(Number(quantity) > 0)) continue;
    const denial = resolveWeaponDenial(rules, category, held[category], quantity, rules.confederationName);
    if (denial) throw Object.assign(new Error(denial), { statusCode: 409, code: 'confederation_weapon_denied' });
  }
}

// Prenos izmedju vojski iste drzave ne mijenja stanje drzave, pa se ne provjerava.
async function ensureTransferAllowedByConfederation(simulationId, sourceArmyId, targetArmyId, stacks) {
  const rows = await all('SELECT id, state_id FROM simulation_armies WHERE simulation_id = ? AND id IN (?, ?);', [simulationId, sourceArmyId, targetArmyId]);
  const stateOf = new Map(rows.map((row) => [Number(row.id), Number(row.state_id)]));
  const targetState = stateOf.get(Number(targetArmyId));
  if (!targetState || targetState === stateOf.get(Number(sourceArmyId))) return;
  await ensureWeaponsAllowedByConfederation(simulationId, targetState, addRows({}, stacks));
}

export {
  countStateWeapons,
  ensureTransferAllowedByConfederation,
  ensureWeaponsAllowedByConfederation,
  loadStateWeaponRoom
};
