import { all, run } from '../../config/database.js';
import { STATE_BUDGET } from '../../../../shared/economy/index.js';
import { findArmyReserveGroupId } from '../simulationArmyCapacityRepository.js';
import { listArmyGroupRows } from '../simulationArmyStructureShared.js';
import { applyArmyGroupNaming } from '../simulationArmyGroupNamingRepository.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from '../simulationArmyStructureWriteHelpers.js';
import { syncStatePots } from '../simulationStateBudgetPotRepository.js';
import { ensureRepublicArmy } from './secessionUnitSplitRepository.js';
import { resolveGroupZone, resolveGroupZones, ARMY_ZONE } from '../../../../shared/weapons/armyReserveGroups.js';

function moveName(table, column, id, value) {
  return run(`UPDATE ${table} SET ${column} = ? WHERE id = ?;`, [value, id]);
}

async function transferTreasuryPot(from, to, category, amount) {
  if (!amount) return;
  await run(
    `INSERT INTO simulation_state_budget_pots (state_id, category, balance) VALUES (?, ?, ?)
     ON CONFLICT (state_id, category) DO UPDATE SET balance = balance + excluded.balance;`,
    [to, category, amount]
  );
  await run('UPDATE simulation_state_budget_pots SET balance = balance - ? WHERE state_id = ? AND category = ?;', [amount, from, category]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [amount, to]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [amount, from]);
}

async function distributeDissolutionTreasury(confederationId, terms, incoming) {
  await syncStatePots(confederationId);
  const pots = await all('SELECT category, balance FROM simulation_state_budget_pots WHERE state_id = ?;', [confederationId]);
  const [reserved] = await all('SELECT COALESCE(SUM(balance), 0) AS balance FROM simulation_army_budget_pots WHERE state_id = ?;', [confederationId]);
  const military = Math.max(0, pots.find(({ category }) => category === STATE_BUDGET.MILITARY)?.balance ?? 0);
  const backing = reserved.balance > 0 ? Math.min(1, military / reserved.balance) : 0;
  for (const [memberId, amount] of incoming) {
    await syncStatePots(memberId);
    await transferTreasuryPot(confederationId, memberId, STATE_BUDGET.MILITARY, Math.floor(amount * backing * 100) / 100);
  }
  const recipients = terms.treasury.filter(({ memberId }) => memberId !== terms.successorId);
  for (const { category, balance } of pots) {
    const free = Math.max(0, balance - (category === STATE_BUDGET.MILITARY ? reserved.balance : 0));
    const freeCents = Math.round(free * 100);
    for (const { memberId, percent } of recipients) {
      await syncStatePots(memberId);
      await transferTreasuryPot(confederationId, memberId, category, Math.floor(freeCents * percent / 100) / 100);
    }
  }
}

async function moveArmy(simulationId, confederationId, { id, memberId, name }, successorId) {
  await moveName('simulation_armies', 'name', id, name);
  if (memberId === successorId) return;
  await run('UPDATE simulation_armies SET state_id = ? WHERE id = ?;', [memberId, id]);
  await run('UPDATE simulation_army_budget_pots SET state_id = ? WHERE army_id = ?;', [memberId, id]);
  await run('UPDATE simulation_army_budget_shares SET state_id = ?, percent = 0 WHERE army_id = ?;', [memberId, id]);
  await run('UPDATE simulation_armies SET base_city_id = NULL WHERE id = ?;', [id]);
  await run('UPDATE simulation_army_groups SET map_cell = NULL, map_order = NULL, move_progress = 0 WHERE army_id = ?;', [id]);
  for (const table of ['simulation_mandates', 'simulation_mandate_posts']) {
    await run(`UPDATE OR IGNORE ${table} SET state_id = ? WHERE state_id = ? AND post = ?;`,
      [memberId, confederationId, `general:${id}`]);
  }
  await run('UPDATE simulation_general_goals SET state_id = ? WHERE simulation_id = ? AND army_id = ?;',
    [memberId, simulationId, id]);
}

async function reserveFor(simulationId, armyId) {
  const existing = await findArmyReserveGroupId(simulationId, armyId);
  if (existing !== null) return existing;
  const result = await run(
    `INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name, is_default)
     VALUES (?, ?, 'unit', 'Rezerva', 1);`, [simulationId, armyId]
  );
  return result.lastID;
}

async function moveUnit(simulationId, unit, armyId) {
  if (unit.armyId === armyId) return;
  const rows = await listArmyGroupRows(simulationId, unit.armyId);
  const zone = resolveGroupZone(resolveGroupZones(rows), unit.id);
  const parent = zone.zone === ARMY_ZONE.ACTIVE && !zone.phase ? null : await reserveFor(simulationId, armyId);
  await run(
    `UPDATE simulation_army_groups SET army_id = ?, parent_group_id = ?, map_cell = NULL,
       map_order = NULL, move_progress = 0 WHERE id = ?;`, [armyId, parent, unit.id]
  );
  await run('UPDATE simulation_army_weapon_stacks SET army_id = ? WHERE group_id = ?;', [armyId, unit.id]);
  await applyArmyGroupNaming(simulationId, unit.armyId);
  await applyArmyGroupNaming(simulationId, armyId);
}

async function distributeWeapons(simulationId, assignments, armyFor) {
  const stacks = new Map();
  const totals = new Map();
  for (const { id, quantity } of assignments) totals.set(id, (totals.get(id) ?? 0) + quantity);
  for (const [id, quantity] of totals) {
    const [stack] = await all('SELECT * FROM simulation_army_weapon_stacks WHERE id = ?;', [id]);
    stacks.set(id, stack);
    if (stack.quantity === quantity) await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [id]);
    else await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity - ? WHERE id = ?;', [quantity, id]);
  }
  for (const { id, memberId, quantity } of assignments) {
    const armyId = await armyFor(memberId);
    const reserve = await reserveFor(simulationId, armyId);
    const signature = { ...resolveStackMergeSignature(stacks.get(id)), transitKind: null, transitReadyTurn: null };
    await upsertWeaponStackInGroup(simulationId, armyId, reserve, signature, quantity, { capacity: 'skip' });
  }
}

async function distributeDissolutionAssets(simulationId, { confederationId, members, inventory }, terms) {
  const nameOf = new Map(members.map(({ stateId, name }) => [stateId, name]));
  const ownerOf = new Map(terms.armies.map(({ id, memberId }) => [id, memberId]));
  const selectedArmy = new Map();
  const incoming = new Map();
  for (const { id, memberId } of terms.armies) {
    if (memberId === terms.successorId) continue;
    const [pot] = await all('SELECT balance FROM simulation_army_budget_pots WHERE army_id = ?;', [id]);
    incoming.set(memberId, (incoming.get(memberId) ?? 0) + (pot?.balance ?? 0));
  }
  await distributeDissolutionTreasury(confederationId, terms, incoming);
  for (const army of terms.armies) {
    await moveArmy(simulationId, confederationId, army, terms.successorId);
    if (!selectedArmy.has(army.memberId)) selectedArmy.set(army.memberId, army.id);
  }
  async function armyFor(memberId) {
    if (!selectedArmy.has(memberId)) {
      selectedArmy.set(memberId, await ensureRepublicArmy(simulationId, memberId, nameOf.get(memberId)));
    }
    return selectedArmy.get(memberId);
  }
  // Naoružanje se obrađuje prije jedinica, dok je identifikator svake savezne zalihe još važeći.
  const byId = new Map(inventory.units.map((unit) => [unit.id, unit]));
  await distributeWeapons(simulationId, terms.weapons, armyFor);
  for (const { id, memberId } of terms.units) {
    const unit = byId.get(id);
    if ((ownerOf.get(unit.armyId) ?? terms.successorId) !== memberId) {
      await moveUnit(simulationId, unit, await armyFor(memberId));
    }
  }
  return armyFor;
}

export { distributeDissolutionAssets };
