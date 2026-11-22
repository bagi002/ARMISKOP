import { all } from '../../config/database.js';
import { TRADE_DISCOUNT_SHARE, resolvePassageGrants } from '../../../../shared/diplomacy/index.js';
import { findActiveTreaty, listActiveTreaties } from './treatyRepository.js';

// Pravo prolaza i savez za kretanje (REQ-SW-366): { drzava: [drzave po cijoj teritoriji smije] }.
async function loadPassageMap(simulationId) {
  const passage = {};
  for (const treaty of await listActiveTreaties(simulationId)) {
    for (const [user, owner] of resolvePassageGrants(treaty)) {
      const key = String(user);
      passage[key] = [...new Set([...(passage[key] ?? []), owner])];
    }
  }
  return passage;
}

// Trgovinski sporazum (REQ-SW-365): popust kupcu pri prodaji naoruzanja izmedju strana sporazuma.
async function resolveTradeDiscountShare(simulationId, sellerStateId, buyerStateId) {
  return (await findActiveTreaty(simulationId, 'trade', sellerStateId, buyerStateId)) ? TRADE_DISCOUNT_SHARE : 0;
}

// Da li su dvije drzave aktivni protivnici u nekom ratu.
async function areStatesAtWar(simulationId, left, right) {
  const [row] = await all(
    `SELECT 1 FROM simulation_war_participants a
     INNER JOIN simulation_war_participants b ON b.war_id = a.war_id AND b.side != a.side
     INNER JOIN simulation_wars w ON w.id = a.war_id
     WHERE a.simulation_id = ? AND w.status = 'active' AND a.status = 'active' AND b.status = 'active'
       AND a.state_id = ? AND b.state_id = ? LIMIT 1;`,
    [simulationId, left, right]
  );
  return Boolean(row);
}

async function listDiplomacyStates(simulationId) {
  const rows = await all(
    'SELECT id, name, color, is_confederation FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL ORDER BY name COLLATE NOCASE;',
    [simulationId]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name, color: row.color ?? null, isConfederation: Number(row.is_confederation) === 1 }));
}

export { areStatesAtWar, listDiplomacyStates, loadPassageMap, resolveTradeDiscountShare };
