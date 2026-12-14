import { AIR_CATEGORIES } from '../../../../shared/military/index.js';
import { armyPointsSql, weaponPointsSql } from '../../../../shared/weapons/weaponPoints.js';
import { all } from '../../config/database.js';

// Poeni KoV i RV+PVO drzave (REQ-SW-765). KoV su poeni jedinica kao na stranici drzave (bez Rezerve);
// RV i PVO ukljucuju i Rezervu i neisporucene ugovore, da se odnos ne probije prije isporuke.
const AIR_LIST = AIR_CATEGORIES.map((category) => `'${category}'`).join(', ');

async function loadBranchPoints(simulationId, stateId) {
  const [held] = await all(
    `SELECT SUM(CASE WHEN w.category IN (${AIR_LIST}) THEN 0 ELSE w.quantity * ${armyPointsSql('w.')} END) AS land,
            SUM(CASE WHEN w.category IN (${AIR_LIST}) THEN w.quantity * ${weaponPointsSql('w.')} ELSE 0 END) AS air
     FROM simulation_army_weapon_stacks w INNER JOIN simulation_armies a ON a.id = w.army_id
     WHERE a.simulation_id = ? AND a.state_id = ?;`,
    [simulationId, stateId]
  );
  const [pending] = await all(
    `SELECT SUM(b.quantity * ${weaponPointsSql('p.')}) AS air FROM simulation_procurement_batches b
       INNER JOIN simulation_procurement_contracts c ON c.id = b.contract_id
       INNER JOIN simulation_company_products p ON p.id = c.product_id
      WHERE c.simulation_id = ? AND c.state_id = ? AND p.category IN (${AIR_LIST})
        AND b.status <> 'delivered' AND c.status NOT IN ('completed', 'cancelled');`,
    [simulationId, stateId]
  );
  return { land: Number(held?.land) || 0, air: (Number(held?.air) || 0) + (Number(pending?.air) || 0) };
}

export { loadBranchPoints };
